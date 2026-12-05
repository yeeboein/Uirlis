import AVFoundation
import CoreBluetooth
import CoreNFC
import SwiftRs
import Tauri
import UIKit
import UserNotifications
import WebKit

// MARK: - argument models

struct WriteArgs: Decodable {
    let kind: String   // "text" or "url"
    let value: String
}

struct ScanArgs: Decodable {
    var timeoutMs: UInt64?
}

struct NotifyArgs: Decodable {
    let title: String
    var body: String?
}

// MARK: - NFC

@available(iOS 13.0, *)
class NFCReader: NSObject, NFCNDEFReaderSessionDelegate {
    var session: NFCNDEFReaderSession?
    var invoke: Invoke?
    var writePayload: NFCNDEFPayload?

    func read(_ invoke: Invoke) {
        guard NFCNDEFReaderSession.readingAvailable else {
            invoke.reject("NFC is not available on this device")
            return
        }
        self.invoke = invoke
        self.writePayload = nil
        session = NFCNDEFReaderSession(delegate: self, queue: nil, invalidateAfterFirstRead: true)
        session?.alertMessage = "Hold your iPhone near the tag"
        session?.begin()
    }

    func write(_ invoke: Invoke, payload: NFCNDEFPayload) {
        guard NFCNDEFReaderSession.readingAvailable else {
            invoke.reject("NFC is not available on this device")
            return
        }
        self.invoke = invoke
        self.writePayload = payload
        session = NFCNDEFReaderSession(delegate: self, queue: nil, invalidateAfterFirstRead: false)
        session?.alertMessage = "Hold your iPhone near the tag to write"
        session?.begin()
    }

    // Reading
    func readerSession(_ session: NFCNDEFReaderSession, didDetectNDEFs messages: [NFCNDEFMessage]) {
        var records: [[String: Any]] = []
        for msg in messages {
            for rec in msg.records {
                records.append(recordToDict(rec))
            }
        }
        invoke?.resolve(["available": true, "records": records])
        invoke = nil
    }

    // Writing (needs the tag variant to connect & write)
    func readerSession(_ session: NFCNDEFReaderSession, didDetect tags: [NFCNDEFTag]) {
        guard let payload = writePayload, let tag = tags.first else { return }
        session.connect(to: tag) { error in
            if let error = error {
                session.invalidate(errorMessage: error.localizedDescription)
                self.invoke?.reject("Could not connect: \(error.localizedDescription)")
                self.invoke = nil
                return
            }
            tag.queryNDEFStatus { status, _, _ in
                if status == .readOnly {
                    session.invalidate(errorMessage: "Tag is read-only")
                    self.invoke?.reject("Tag is read-only")
                    self.invoke = nil
                    return
                }
                let message = NFCNDEFMessage(records: [payload])
                tag.writeNDEF(message) { error in
                    if let error = error {
                        session.invalidate(errorMessage: error.localizedDescription)
                        self.invoke?.reject("Write failed: \(error.localizedDescription)")
                    } else {
                        session.alertMessage = "Written"
                        session.invalidate()
                        self.invoke?.resolve(["available": true, "written": true])
                    }
                    self.invoke = nil
                }
            }
        }
    }

    func readerSession(_ session: NFCNDEFReaderSession, didInvalidateWithError error: Error) {
        // If we already resolved, invoke is nil and this is just the normal end-of-session.
        if let invoke = self.invoke {
            let ns = error as NSError
            if ns.code == NFCReaderError.readerSessionInvalidationErrorUserCanceled.rawValue {
                invoke.reject("Cancelled")
            } else {
                invoke.reject(error.localizedDescription)
            }
            self.invoke = nil
        }
        self.session = nil
    }

    private func recordToDict(_ rec: NFCNDEFPayload) -> [String: Any] {
        var out: [String: Any] = [:]
        out["tnf"] = rec.typeNameFormat.rawValue
        out["type"] = String(data: rec.type, encoding: .utf8) ?? rec.type.map { String(format: "%02x", $0) }.joined()
        // Best-effort text/URI decoding. wellKnownTypeTextPayload() returns a
        // non-optional tuple (String?, Locale?), so it can't be used with `if let`.
        let (textPayload, _) = rec.wellKnownTypeTextPayload()
        if let url = rec.wellKnownTypeURIPayload() {
            out["kind"] = "url"
            out["text"] = url.absoluteString
        } else if let text = textPayload {
            out["kind"] = "text"
            out["text"] = text
        } else {
            out["kind"] = "raw"
            out["text"] = String(data: rec.payload, encoding: .utf8) ?? rec.payload.map { String(format: "%02x", $0) }.joined()
        }
        return out
    }
}

// MARK: - Bluetooth LE

class BLEScanner: NSObject, CBCentralManagerDelegate {
    var manager: CBCentralManager?
    var invoke: Invoke?
    var found: [String: [String: Any]] = [:]
    var timer: Timer?

    func scan(_ invoke: Invoke, timeoutMs: UInt64) {
        self.invoke = invoke
        self.found = [:]
        manager = CBCentralManager(delegate: self, queue: nil)
        let seconds = Double(timeoutMs) / 1000.0
        DispatchQueue.main.asyncAfter(deadline: .now() + (seconds > 0 ? seconds : 6.0)) { [weak self] in
            self?.finish()
        }
    }

    func available(_ invoke: Invoke) {
        // Spin up a manager briefly to read authorization/state.
        let m = CBCentralManager(delegate: nil, queue: nil)
        let state = m.state
        invoke.resolve(["available": state == .poweredOn, "state": state.rawValue])
    }

    func finish() {
        manager?.stopScan()
        invoke?.resolve(["available": true, "devices": Array(found.values)])
        invoke = nil
        manager = nil
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        switch central.state {
        case .poweredOn:
            central.scanForPeripherals(withServices: nil, options: [CBCentralManagerScanOptionAllowDuplicatesKey: false])
        case .unauthorized:
            invoke?.reject("Bluetooth permission denied")
            invoke = nil
        case .poweredOff:
            invoke?.reject("Bluetooth is turned off")
            invoke = nil
        default:
            break
        }
    }

    func centralManager(_ central: CBCentralManager, didDiscover peripheral: CBPeripheral,
                        advertisementData: [String: Any], rssi RSSI: NSNumber) {
        let id = peripheral.identifier.uuidString
        let name = peripheral.name
            ?? (advertisementData[CBAdvertisementDataLocalNameKey] as? String)
            ?? "Unknown"
        var dev: [String: Any] = ["id": id, "name": name, "rssi": RSSI.intValue]

        if let tx = advertisementData[CBAdvertisementDataTxPowerLevelKey] as? NSNumber {
            dev["txPower"] = tx.intValue
            // Rough path-loss distance estimate from TX power and RSSI.
            let ratio = (tx.doubleValue - RSSI.doubleValue) / 20.0
            dev["distanceM"] = Double(pow(10.0, ratio)).rounded(toPlaces: 1)
        }
        if let conn = advertisementData[CBAdvertisementDataIsConnectable] as? NSNumber {
            dev["connectable"] = conn.boolValue
        }
        if let mfg = advertisementData[CBAdvertisementDataManufacturerDataKey] as? Data {
            let bytes = [UInt8](mfg)
            dev["manufacturerData"] = bytes.map { String(format: "%02x", $0) }.joined()
            if bytes.count >= 2 {
                dev["companyId"] = Int(bytes[0]) | (Int(bytes[1]) << 8)
            }
        }
        if let uuids = advertisementData[CBAdvertisementDataServiceUUIDsKey] as? [CBUUID] {
            dev["services"] = uuids.map { $0.uuidString }
        }
        if let overflow = advertisementData[CBAdvertisementDataOverflowServiceUUIDsKey] as? [CBUUID] {
            dev["overflowServices"] = overflow.map { $0.uuidString }
        }
        if let svcData = advertisementData[CBAdvertisementDataServiceDataKey] as? [CBUUID: Data] {
            var out: [String: String] = [:]
            for (k, v) in svcData { out[k.uuidString] = [UInt8](v).map { String(format: "%02x", $0) }.joined() }
            dev["serviceData"] = out
        }
        // Keep the strongest sighting (closest) when a device re-advertises.
        if let prev = found[id]?["rssi"] as? Int, prev >= RSSI.intValue {
            // keep previous (stronger or equal) but refresh any newly-seen fields
            var merged = found[id]!
            for (k, v) in dev where merged[k] == nil { merged[k] = v }
            found[id] = merged
        } else {
            found[id] = dev
        }
    }
}

extension Double {
    func rounded(toPlaces places: Int) -> Double {
        let d = pow(10.0, Double(places))
        return (self * d).rounded() / d
    }
}

// MARK: - QR scanner (native camera, avoids WKWebView getUserMedia limits)

class QRScanner: NSObject, AVCaptureMetadataOutputObjectsDelegate {
    var invoke: Invoke?
    var session: AVCaptureSession?
    weak var vc: UIViewController?
    var done = false

    func scan(_ invoke: Invoke) {
        self.invoke = invoke
        self.done = false
        DispatchQueue.main.async { self.present() }
    }

    private func topViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap { $0.windows }.first { $0.isKeyWindow } ?? scenes.first?.windows.first
        var top = window?.rootViewController
        while let p = top?.presentedViewController { top = p }
        return top
    }

    private func finish(_ value: String?) {
        if done { return }
        done = true
        session?.stopRunning()
        DispatchQueue.main.async {
            self.vc?.dismiss(animated: true)
            if let value = value {
                self.invoke?.resolve(["available": true, "value": value])
            } else {
                self.invoke?.resolve(["available": true, "cancelled": true])
            }
            self.invoke = nil
        }
    }

    private func present() {
        let session = AVCaptureSession()
        guard let device = AVCaptureDevice.default(for: .video),
              let input = try? AVCaptureDeviceInput(device: device),
              session.canAddInput(input) else {
            invoke?.resolve(["available": false, "reason": "No camera available"])
            invoke = nil
            return
        }
        session.addInput(input)
        let output = AVCaptureMetadataOutput()
        guard session.canAddOutput(output) else {
            invoke?.resolve(["available": false, "reason": "Camera output unavailable"])
            invoke = nil
            return
        }
        session.addOutput(output)
        output.setMetadataObjectsDelegate(self, queue: .main)
        output.metadataObjectTypes = [.qr]
        self.session = session

        let controller = UIViewController()
        controller.view.backgroundColor = .black
        let preview = AVCaptureVideoPreviewLayer(session: session)
        preview.frame = UIScreen.main.bounds
        preview.videoGravity = .resizeAspectFill
        controller.view.layer.addSublayer(preview)

        let label = UILabel()
        label.text = "Point at the QR code in the receiver window"
        label.textColor = .white
        label.textAlignment = .center
        label.numberOfLines = 0
        label.translatesAutoresizingMaskIntoConstraints = false
        controller.view.addSubview(label)

        let cancel = UIButton(type: .system)
        cancel.setTitle("Cancel", for: .normal)
        cancel.setTitleColor(.white, for: .normal)
        cancel.backgroundColor = UIColor(white: 0, alpha: 0.5)
        cancel.layer.cornerRadius = 12
        cancel.translatesAutoresizingMaskIntoConstraints = false
        cancel.addTarget(self, action: #selector(cancelTapped), for: .touchUpInside)
        controller.view.addSubview(cancel)

        NSLayoutConstraint.activate([
            label.leadingAnchor.constraint(equalTo: controller.view.leadingAnchor, constant: 24),
            label.trailingAnchor.constraint(equalTo: controller.view.trailingAnchor, constant: -24),
            label.topAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.topAnchor, constant: 24),
            cancel.centerXAnchor.constraint(equalTo: controller.view.centerXAnchor),
            cancel.bottomAnchor.constraint(equalTo: controller.view.safeAreaLayoutGuide.bottomAnchor, constant: -30),
            cancel.widthAnchor.constraint(equalToConstant: 140),
            cancel.heightAnchor.constraint(equalToConstant: 48),
        ])

        controller.modalPresentationStyle = .fullScreen
        self.vc = controller
        topViewController()?.present(controller, animated: true)
        DispatchQueue.global(qos: .userInitiated).async { session.startRunning() }
    }

    @objc private func cancelTapped() { finish(nil) }

    func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput metadataObjects: [AVMetadataObject],
                        from connection: AVCaptureConnection) {
        guard let obj = metadataObjects.first as? AVMetadataMachineReadableCodeObject,
              let value = obj.stringValue else { return }
        finish(value)
    }
}

// MARK: - Plugin

class UirlisNativePlugin: Plugin {
    let qr = QRScanner()
    var nfc: AnyObject?
    let ble = BLEScanner()

    @objc public func nfcAvailable(_ invoke: Invoke) throws {
        if #available(iOS 13.0, *) {
            invoke.resolve(["available": NFCNDEFReaderSession.readingAvailable])
        } else {
            invoke.resolve(["available": false, "reason": "iOS 13+ required"])
        }
    }

    @objc public func nfcRead(_ invoke: Invoke) throws {
        if #available(iOS 13.0, *) {
            let reader = NFCReader()
            self.nfc = reader
            reader.read(invoke)
        } else {
            invoke.reject("iOS 13+ required")
        }
    }

    @objc public func nfcWrite(_ invoke: Invoke) throws {
        let args = try invoke.parseArgs(WriteArgs.self)
        if #available(iOS 13.0, *) {
            let payload: NFCNDEFPayload?
            if args.kind == "url", let url = URL(string: args.value) {
                payload = NFCNDEFPayload.wellKnownTypeURIPayload(url: url)
            } else {
                payload = NFCNDEFPayload.wellKnownTypeTextPayload(string: args.value, locale: Locale(identifier: "en"))
            }
            guard let payload = payload else {
                invoke.reject("Could not build the tag payload")
                return
            }
            let reader = NFCReader()
            self.nfc = reader
            reader.write(invoke, payload: payload)
        } else {
            invoke.reject("iOS 13+ required")
        }
    }

    @objc public func bleAvailable(_ invoke: Invoke) throws {
        ble.available(invoke)
    }

    @objc public func bleScan(_ invoke: Invoke) throws {
        let args = try invoke.parseArgs(ScanArgs.self)
        ble.scan(invoke, timeoutMs: args.timeoutMs ?? 6000)
    }

    @objc public func qrScan(_ invoke: Invoke) throws {
        qr.scan(invoke)
    }

    @objc public func notify(_ invoke: Invoke) throws {
        let args = try invoke.parseArgs(NotifyArgs.self)
        let center = UNUserNotificationCenter.current()
        center.requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            guard granted else {
                invoke.resolve(["available": false, "reason": "Notifications not allowed"])
                return
            }
            let content = UNMutableNotificationContent()
            content.title = args.title
            content.body = args.body ?? ""
            content.sound = .default
            let req = UNNotificationRequest(identifier: UUID().uuidString, content: content,
                                            trigger: UNTimeIntervalNotificationTrigger(timeInterval: 0.1, repeats: false))
            center.add(req) { error in
                if let error = error {
                    invoke.resolve(["available": false, "reason": error.localizedDescription])
                } else {
                    invoke.resolve(["available": true])
                }
            }
        }
    }
}

@_cdecl("init_plugin_uirlis_native")
func initPlugin() -> Plugin {
    return UirlisNativePlugin()
}
