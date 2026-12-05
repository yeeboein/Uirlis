# Uirlis — NFC handoff

For the Mac/Xcode session. **Read this first: the NFC code already exists and works.**
The reason NFC shows "disabled" is **not** missing code — it's **code signing**. On a free
Apple ID sideload, the NFC entitlement is stripped, so `NFCNDEFReaderSession.readingAvailable`
returns `false` and the app honestly reports NFC as unavailable.

So this is mostly a **signing/capability task on the Mac**, not a coding task. The sections
below give you (1) what to actually do, (2) the full existing code so you don't rewrite it,
(3) the exact JS⇆native contract any change must keep, and (4) how it looks/behaves.

---

## 1. What actually needs to happen (the real fix)

NFC on iOS requires the entitlement `com.apple.developer.nfc.readersession.formats`,
and iOS only honors it when the app is **signed with a paid Apple Developer cert + a
provisioning profile that has the "Near Field Communication Tag Reading" capability.**
A free Apple ID can't grant it.

On your Mac (you have a paid Apple Developer account, right? — that's the one hard
requirement; if not, NFC cannot be turned on, full stop):

1. Open the generated Xcode project (`src-tauri/gen/apple/*.xcodeproj`) after `npx tauri ios init`,
   or build with `npx tauri ios build`.
2. In **Signing & Capabilities** for the app target:
   - Turn **on** automatic signing with your paid **Team**.
   - Click **+ Capability → Near Field Communication Tag Reading**. Xcode adds the
     entitlement + registers it on your App ID.
3. Confirm the `.entitlements` file ends up with:
   ```xml
   <key>com.apple.developer.nfc.readersession.formats</key>
   <array><string>NDEF</string></array>
   ```
4. `Info.plist` already has `NFCReaderUsageDescription` (our CI adds it). Keep it.
5. Build + install. On the real phone, open Lab → **Copy tag** — the "NFC not available"
   banner should be gone and holding a tag should read it.

**What to send me back:** whatever signing setup you land on so I can fold it into the CI
build. Specifically:
- The exact `.entitlements` contents.
- Whether you used automatic or manual signing, and the Team ID / provisioning profile name.
- Any change you made to the Swift (ideally none — see below) or the workflow.
- If you added raw-tag reading (see §5), the new Swift + the command names you used.

Our CI currently builds **unsigned** (`CODE_SIGNING_ALLOWED=NO`) for free sideload. NFC can't
work on that artifact. If you want NFC in the shipped IPA, the CI build has to be signed with
your paid cert — that's the decision this handoff is really about.

---

## 2. The existing native code (already in the repo — do NOT rewrite)

File: `src-tauri/plugins/uirlis-native/ios/Sources/UirlisNativePlugin.swift`

It already does NDEF **read** and **write** with CoreNFC. This is the whole NFC class:

```swift
@available(iOS 13.0, *)
class NFCReader: NSObject, NFCNDEFReaderSessionDelegate {
    var session: NFCNDEFReaderSession?
    var invoke: Invoke?
    var writePayload: NFCNDEFPayload?

    func read(_ invoke: Invoke) {
        guard NFCNDEFReaderSession.readingAvailable else {
            invoke.reject("NFC is not available on this device"); return
        }
        self.invoke = invoke; self.writePayload = nil
        session = NFCNDEFReaderSession(delegate: self, queue: nil, invalidateAfterFirstRead: true)
        session?.alertMessage = "Hold your iPhone near the tag"
        session?.begin()
    }

    func write(_ invoke: Invoke, payload: NFCNDEFPayload) {
        guard NFCNDEFReaderSession.readingAvailable else {
            invoke.reject("NFC is not available on this device"); return
        }
        self.invoke = invoke; self.writePayload = payload
        session = NFCNDEFReaderSession(delegate: self, queue: nil, invalidateAfterFirstRead: false)
        session?.alertMessage = "Hold your iPhone near the tag to write"
        session?.begin()
    }
    // didDetectNDEFs → resolve {available:true, records:[...]}
    // didDetect tags → connect, queryNDEFStatus, writeNDEF → resolve {available:true, written:true}
    // didInvalidateWithError → reject("Cancelled") on user cancel, else the error
    // recordToDict → {tnf, type, kind:"url"|"text"|"raw", text}
}
```

Plugin entry points (also already present):
```swift
@objc public func nfcAvailable(_ invoke: Invoke) throws {
    if #available(iOS 13.0, *) { invoke.resolve(["available": NFCNDEFReaderSession.readingAvailable]) }
    else { invoke.resolve(["available": false, "reason": "iOS 13+ required"]) }
}
@objc public func nfcRead(_ invoke: Invoke) throws { /* NFCReader().read(invoke) */ }
@objc public func nfcWrite(_ invoke: Invoke) throws {
    let args = try invoke.parseArgs(WriteArgs.self)   // {kind:"text"|"url", value}
    // url → NFCNDEFPayload.wellKnownTypeURIPayload; else wellKnownTypeTextPayload
    // NFCReader().write(invoke, payload:)
}
struct WriteArgs: Decodable { let kind: String; let value: String }
```

If NDEF read/write is all you need, **you do not touch this file at all** — you only sign.

---

## 3. The JS ⇆ native contract (keep this stable)

If you change or add native commands, keep these shapes so the phone UI keeps working.

Invoke prefix: `plugin:uirlis-native|<command>`. Registered in six places
(`build.rs`, `permissions/default.toml`, `commands.rs`, `mobile.rs`, `desktop.rs`, `lib.rs`) —
a new command must be added to all six (copy how `qr_scan` is wired).

| Command (Rust/JS) | Swift method | Payload in | Resolves |
|---|---|---|---|
| `nfc_available` | `nfcAvailable` | — | `{available: bool, reason?}` |
| `nfc_read` | `nfcRead` | — | `{available: true, records: [{tnf, type, kind, text}]}` |
| `nfc_write` | `nfcWrite` | `{payload: {kind:"text"\|"url", value}}` | `{available: true, written: true}` |

JS helpers (`src/native.js`), don't rename:
```js
const nfcAvailNative = () => natPlugin('nfc_available');
const nfcReadNative  = () => natPlugin('nfc_read');
const nfcWriteNative = (kind, value) => natPlugin('nfc_write', { payload: { kind, value } });
```
Record shape the UI reads: `kind` is `"url"`, `"text"`, or `"raw"`; `text` is the decoded
string (URL string, text, or hex for raw).

---

## 4. How it looks / behaves (the UI, already built)

File: `src/tools5.js`. Two tools, no change needed unless you add features:

- **Copy tag** — a "Scan a tag" button. Calls `nfcReadNative()`, shows the first record's
  kind + text, and stashes it in `S.tagClip`. Shows an info note that real reads need a
  physical tag; in browser preview it shows sample data. Has an "Open Paste tag" button.
- **Paste tag** — if something was copied, shows it and a "Write to this tag" button that
  calls `nfcWriteNative(kind, value)`; toasts "Written to tag". A "Clear" button empties the clip.

When `nfcAvailNative()` reports `{available:false}`, the NFC reader currently shows an
up-front banner explaining the free-cert limitation. **Once you sign with the paid cert,
that banner disappears on its own** — it's driven by the real `readingAvailable` value,
so no JS change is needed.

---

## 5. Optional: raw tag reading (only if you want more than NDEF)

NDEF covers normal read/write. Raw protocols — MIFARE Ultralight, ISO 15693, FeliCa,
pet chips, library tags — need `NFCTagReaderSession` (not NDEF) and the **same paid
entitlement**. These are currently in the app's `DEMO` set (interface previews) in
`src/native.js`. If you implement them:

- Add a `NFCTagReaderSession` class in the Swift file.
- Expose new commands (e.g. `nfc_read_raw`) wired through all six plugin files like `qr_scan`.
- Resolve `{available, uid, techType, blocks:[...]}` or similar and tell me the exact shape
  so I can build the UI and move those tools out of `DEMO`.

Not required for "turn NFC on" — that's just signing + the NDEF code that already exists.

---

## TL;DR
- The Swift NFC code is done. Don't rewrite it.
- NFC is off **only** because the build is unsigned / free-cert. Sign with a **paid** Apple
  Developer cert + the **Near Field Communication Tag Reading** capability.
- Send me: your `.entitlements`, your signing choice (Team ID / profile), and any Swift or
  workflow changes. I'll fold signing into the CI so the shipped IPA has NFC.
- The phone UI and the JS⇆native contract already handle everything — keep the command
  names and return shapes in §3.
