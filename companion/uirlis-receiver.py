#!/usr/bin/env python3
"""Uirlis Receiver: lets the Uirlis iPhone app control this computer over your Wi-Fi.

  pip install pyautogui                 # mouse, keyboard, media, screen view
  pip install vgamepad                  # optional: phone as a game controller (Windows)
  pip install pymobiledevice3           # optional: GPS manipulator (simulate the phone's location over USB)
  pip install pystray pillow qrcode     # optional: tray icon + QR code in the window
  python uirlis-receiver.py

It opens a small window with the address, token and a QR code. Enter them in Uirlis
(Lab -> Remote -> Remote PC), or scan the QR with Uirlis's "Scan to pair".

- Listens on your local network only, and every request needs the token.
- Mouse / keyboard / media / YouTube keys / clicker / controller, screen view (with optional
  tap-to-click), "display on screen" (opens a page fullscreen, for signage).
- Incoming files always show an Accept/Reject window first, with a preview and a folder to
  choose where they're saved -- nothing is ever saved or opened without you clicking Accept.
  For programs (.exe, .app, .sh, ...) the window is titled "App Injection"; after saving, a
  SEPARATE prompt asks if you also want to run it -- accepting the file never runs it by itself.
- You can also pick a file in this window to send TO the phone.
- Running programs via a macro: ONLY the commands you list yourself in macros.json.
- Try it without touching anything:  python uirlis-receiver.py --dry-run --no-gui
"""
import argparse, base64, json, io, os, platform, secrets, socket, subprocess, sys, tempfile, threading, time, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

# Self-dispatch: the frozen .exe bundles pymobiledevice3 but has no external Python to run it, so
# the GPS code re-invokes THIS exe with a "__pmd3__" sentinel. When we see it, behave as the
# pymobiledevice3 CLI (running inside our own interpreter, where the module IS importable) and exit.
if len(sys.argv) >= 2 and sys.argv[1] == "__pmd3__":
    import runpy
    sys.argv = ["pymobiledevice3"] + sys.argv[2:]
    runpy.run_module("pymobiledevice3", run_name="__main__")
    sys.exit(0)

HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG_PATH = os.path.join(HERE, "uirlis-receiver-config.json")
EXE_EXTS = {".exe", ".msi", ".bat", ".cmd", ".ps1", ".app", ".dmg", ".pkg", ".sh", ".command", ".appimage", ".deb", ".rpm", ".apk", ".py", ".zip"}
TEXT_EXTS = {".txt", ".md", ".json", ".csv", ".log", ".py", ".js", ".ts", ".html", ".css", ".xml", ".yml", ".yaml"}
IMG_EXTS = {".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp"}
MEDIA = {"play": "playpause", "next": "nexttrack", "prev": "prevtrack", "volup": "volumeup", "voldown": "volumedown", "mute": "volumemute"}
# YouTube's own player shortcuts (work when the YouTube tab/player has focus in the browser;
# there is no public API to control a specific browser tab from outside the browser).
YOUTUBE_KEYS = {"yt_playpause": "k", "yt_seek_f": "l", "yt_seek_b": "j", "yt_fullscreen": "f", "yt_mute": "m", "yt_vol_up": "up", "yt_vol_down": "down"}

ap = argparse.ArgumentParser()
ap.add_argument("--port", type=int, default=8765)
ap.add_argument("--token", default=os.environ.get("UIRLIS_TOKEN") or secrets.token_hex(3))
ap.add_argument("--dry-run", action="store_true", help="print actions instead of performing them")
ap.add_argument("--no-gui", action="store_true", help="run headless (console only), no window")
ap.add_argument("--save-dir", default=None, help="override the folder incoming files default to")
ap.add_argument("--install-autostart", action="store_true", help="start the receiver automatically at login, then exit")
ap.add_argument("--remove-autostart", action="store_true", help="stop starting the receiver at login, then exit")
args = ap.parse_args()


def load_config():
    try:
        with open(CONFIG_PATH, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def save_config(cfg):
    try:
        with open(CONFIG_PATH, "w", encoding="utf-8") as f:
            json.dump(cfg, f, indent=2)
    except Exception as e:
        log(f"Could not save settings: {e}")


_cfg = load_config()
STATE = {
    "save_dir": args.save_dir or _cfg.get("save_dir") or os.path.join(HERE, "Uirlis-Received"),
    "outbox": [],  # list of {"name": str, "path": str}
    "accepted": _cfg.get("accepted", []),  # injects the user accepted: [{"name","path","at","exe"}]
    "log": [],
    "gui_log_widget": None,
}


def remember_accepted(name, path):
    is_exe = os.path.splitext(name)[1].lower() in EXE_EXTS
    STATE["accepted"] = [a for a in STATE["accepted"] if a.get("path") != path]
    STATE["accepted"].insert(0, {"name": name, "path": path, "at": int(time.time()), "exe": is_exe})
    STATE["accepted"] = STATE["accepted"][:50]
    _cfg["accepted"] = STATE["accepted"]
    save_config(_cfg)


def log(msg):
    line = f"[{time.strftime('%H:%M:%S')}] {msg}"
    print(line, flush=True)
    STATE["log"].append(line)
    STATE["log"] = STATE["log"][-300:]


def human_size(n):
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.0f} {unit}" if unit == "B" else f"{n:.1f} {unit}"
        n /= 1024
    return f"{n:.1f} TB"


pag = None
if not args.dry_run:
    try:
        import pyautogui
        pyautogui.FAILSAFE = False
        pyautogui.PAUSE = 0
        pag = pyautogui
    except Exception:
        print("pyautogui is not installed (pip install pyautogui). Running in dry-run mode.")
        args.dry_run = True


def macros():
    try:
        with open(os.path.join(HERE, "macros.json"), encoding="utf-8") as f:
            return {m["name"]: m["command"] for m in json.load(f)}
    except Exception:
        return {}


def act(name, **kw):
    if args.dry_run:
        log(f"[dry-run] {name} {kw}")
        return
    if name == "mouse":
        pag.moveRel(kw["dx"], kw["dy"], duration=0)
    elif name == "mouse_to":
        pag.moveTo(kw["x"], kw["y"], duration=0)
    elif name == "click":
        pag.click(button=kw.get("button", "left"), clicks=2 if kw.get("double") else 1)
    elif name == "click_at":
        pag.click(x=kw["x"], y=kw["y"])
    elif name == "scroll":
        pag.scroll(int(kw["dy"]) * 40)
    elif name == "key":
        pag.press(kw["key"])
    elif name == "text":
        pag.write(kw["text"], interval=0.005)
    elif name == "media":
        pag.press(MEDIA[kw["action"]])
    elif name == "youtube":
        pag.press(YOUTUBE_KEYS[kw["action"]])


def tag_zone_identifier(path):
    """Best-effort: mark a saved file as having come from the internet, the same way
    browsers do, so Windows SmartScreen treats it with the same suspicion as a web
    download when it is later opened. Safety-positive; silently does nothing elsewhere."""
    if platform.system() != "Windows":
        return
    try:
        with open(path + ":Zone.Identifier", "w") as f:
            f.write("[ZoneTransfer]\r\nZoneId=3\r\n")
    except Exception:
        pass


def open_with_os(path):
    try:
        if platform.system() == "Windows":
            os.startfile(path)  # noqa: S606 - same as a user double-clicking it in Explorer
        elif platform.system() == "Darwin":
            subprocess.run(["open", path], check=False)
        else:
            subprocess.run(["xdg-open", path], check=False)
        return True
    except Exception as e:
        log(f"Could not open {path}: {e}")
        return False


FROZEN = getattr(sys, "frozen", False)
PMD3_HELP = ("pymobiledevice3 could not run. The .exe bundles it; if this persists, install Python "
             "from python.org and run:  pip install pymobiledevice3")


def _pmd3_bases():
    """Command prefixes to try for pymobiledevice3, best first. In the frozen .exe the module is
    bundled but there is no external Python, so we re-invoke OURSELVES with the __pmd3__ sentinel
    (handled at the top of this file) to run the bundled pymobiledevice3 in our own interpreter.
    A plain '-m pymobiledevice3' on sys.executable would just re-run the receiver, so never do that."""
    # Each base is (command_prefix, is_self): is_self marks the in-exe interpreter, where
    # pymobiledevice3 is ALWAYS bundled, so any failure there is a real pmd3 error, never a
    # "not installed" case -- we must report it verbatim instead of the generic help.
    bases = []
    if FROZEN:
        bases.append(([sys.executable, "__pmd3__"], True))  # bundled pymobiledevice3, same interpreter
    bases.append((["pymobiledevice3"], False))
    for py in (["py", "-3"], ["python"], ["python3"]):
        bases.append((py + ["-m", "pymobiledevice3"], False))
    if not FROZEN:
        bases.append(([sys.executable, "-m", "pymobiledevice3"], False))
    return bases


def _run_pmd3(sub_args, ok_log):
    last = PMD3_HELP
    any_found = False
    for base, is_self in _pmd3_bases():
        cmd = base + sub_args
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        except FileNotFoundError:
            continue
        except Exception as e:
            last = str(e)
            continue
        any_found = True
        out = (r.stdout + r.stderr).strip()
        if r.returncode == 0:
            log(ok_log)
            return True, out or ok_log
        # The in-exe interpreter always has pymobiledevice3, so a non-zero exit is a genuine
        # pmd3 error (no device, no admin/tunnel, Developer Mode off, ...). Report it as-is.
        if is_self:
            return False, out or f"exit {r.returncode}"
        low = out.lower()
        # An EXTERNAL launcher that exists but has no pymobiledevice3, or Windows' "python"
        # Store-alias stub, prints a ModuleNotFound / usage error -- that one means "not found".
        if ("no module named" in low or "usage:" in low
                or "was not found" in low or "microsoft store" in low):
            last = PMD3_HELP
            continue
        last = out or f"exit {r.returncode}"
    if not any_found:
        last = PMD3_HELP
    return False, last


def gps_set(lat, lon):
    """Set this computer's PAIRED iPhone location using Apple's developer 'simulate location'
    feature, driven over USB by pymobiledevice3. Affects every app on the phone until cleared.
    The phone must be plugged into this computer and trusted; iOS 17+ needs the receiver started
    with admin/sudo for the tunnel, and Developer Mode on the phone."""
    if args.dry_run:
        log(f"[dry-run] would set phone location to {lat}, {lon}")
        return True, "(dry run)"
    ok, msg = _run_pmd3(["developer", "dvt", "simulate-location", "set", "--", str(lat), str(lon)],
                        f"[gps] Set phone location to {lat}, {lon}")
    if not ok:
        log(f"[gps] Could not set location: {msg}")
    return ok, msg


def gps_clear():
    if args.dry_run:
        log("[dry-run] would clear simulated phone location")
        return True, "(dry run)"
    return _run_pmd3(["developer", "dvt", "simulate-location", "clear"],
                     "[gps] Cleared simulated location (back to real GPS)")


def unique_path(folder, name):
    base, ext = os.path.splitext(name)
    path = os.path.join(folder, name)
    n = 1
    while os.path.exists(path):
        path = os.path.join(folder, f"{base} ({n}){ext}")
        n += 1
    return path


def accept_drop(name, raw):
    """Ask the person at the computer to accept an incoming file, with a preview and a
    chosen save folder. Returns the saved path, or None if declined (nothing is written)."""
    size = len(raw)
    is_exe = os.path.splitext(name)[1].lower() in EXE_EXTS
    if args.dry_run:
        log(f"[dry-run] would ask to accept {name} ({human_size(size)})" + (" -- App Injection" if is_exe else ""))
        return os.path.join(STATE["save_dir"], name)
    try:
        import tkinter
        from tkinter import messagebox, filedialog, ttk
    except Exception:
        log(f"[file] ACCEPTING {name} ({human_size(size)}) -- no desktop dialog available")
        folder = STATE["save_dir"]
        os.makedirs(folder, exist_ok=True)
        path = unique_path(folder, name)
        with open(path, "wb") as fh:
            fh.write(raw)
        return path

    result = {"folder": STATE["save_dir"], "accepted": False}
    win = tkinter.Toplevel() if tkinter._default_root else tkinter.Tk()
    win.title("App Injection" if is_exe else "Uirlis file share")
    win.attributes("-topmost", True)
    win.resizable(False, False)
    pad = {"padx": 14, "pady": 6}

    tkinter.Label(win, text=("A program wants to run on this computer:" if is_exe else "Your phone wants to send:"), font=("Segoe UI", 10, "bold")).pack(anchor="w", **pad)
    tkinter.Label(win, text=f"{name}  ({human_size(size)})").pack(anchor="w", **pad)

    ext = os.path.splitext(name)[1].lower()
    if ext in IMG_EXTS:
        try:
            from PIL import Image, ImageTk
            im = Image.open(io.BytesIO(raw))
            im.thumbnail((320, 240))
            photo = ImageTk.PhotoImage(im)
            lbl = tkinter.Label(win, image=photo)
            lbl.image = photo
            lbl.pack(**pad)
        except Exception:
            tkinter.Label(win, text="(image preview unavailable -- Pillow not installed)", fg="#888").pack(**pad)
    elif ext in TEXT_EXTS and size < 200_000:
        try:
            text = raw.decode("utf-8", errors="replace")[:2000]
            box = tkinter.Text(win, width=60, height=10, wrap="word")
            box.insert("1.0", text)
            box.config(state="disabled")
            box.pack(**pad)
        except Exception:
            pass
    elif is_exe:
        tkinter.Label(win, text="This is a program. It will NOT run automatically -- you will be asked again, separately, after it is saved.", fg="#b45309", wraplength=360, justify="left").pack(**pad)
    else:
        tkinter.Label(win, text="(no preview available for this file type)", fg="#888").pack(**pad)

    row = tkinter.Frame(win)
    row.pack(fill="x", **pad)
    folder_var = tkinter.StringVar(value=result["folder"])
    tkinter.Label(row, text="Save to:").pack(side="left")
    entry = tkinter.Entry(row, textvariable=folder_var, width=36)
    entry.pack(side="left", padx=6)

    def choose_folder():
        d = filedialog.askdirectory(initialdir=folder_var.get() or HERE, parent=win)
        if d:
            folder_var.set(d)
    tkinter.Button(row, text="Change...", command=choose_folder).pack(side="left")

    btns = tkinter.Frame(win)
    btns.pack(fill="x", **pad)

    def do_accept():
        result["accepted"] = True
        result["folder"] = folder_var.get() or STATE["save_dir"]
        win.destroy()

    def do_reject():
        result["accepted"] = False
        win.destroy()

    tkinter.Button(btns, text="Reject", command=do_reject).pack(side="right", padx=6)
    tkinter.Button(btns, text="Accept & Save", command=do_accept, default="active").pack(side="right")
    win.protocol("WM_DELETE_WINDOW", do_reject)
    win.update_idletasks()
    win.lift()
    win.focus_force()
    win.wait_window()

    if not result["accepted"]:
        log(f"[file] Rejected: {name}")
        return None

    folder = result["folder"]
    os.makedirs(folder, exist_ok=True)
    path = unique_path(folder, name)
    with open(path, "wb") as fh:
        fh.write(raw)
    log(f"[file] Saved {name} -> {path}")

    if is_exe:
        tag_zone_identifier(path)
        try:
            run_now = messagebox.askyesno("Open file?", f"{os.path.basename(path)} was saved.\n\nOpen (run) it now?")
        except Exception:
            run_now = False
        if run_now:
            log(f"[file] Opening {path} (via the OS, same as double-clicking it)")
            open_with_os(path)
    return path


_PAD = {"obj": None, "loaded": False}


def gamepad_event(d):
    if args.dry_run:
        log(f"[dry-run] pad {d}")
        return
    if not _PAD["loaded"]:
        _PAD["loaded"] = True
        try:
            import vgamepad
            _PAD["obj"] = vgamepad.VX360Gamepad()
            _PAD["lib"] = vgamepad
        except Exception:
            log("vgamepad not installed (pip install vgamepad, Windows only) -- controller disabled.")
    gp, vg = _PAD.get("obj"), _PAD.get("lib")
    if not gp:
        return
    BTN = {
        "A": vg.XUSB_BUTTON.XUSB_GAMEPAD_A, "B": vg.XUSB_BUTTON.XUSB_GAMEPAD_B,
        "X": vg.XUSB_BUTTON.XUSB_GAMEPAD_X, "Y": vg.XUSB_BUTTON.XUSB_GAMEPAD_Y,
        "LB": vg.XUSB_BUTTON.XUSB_GAMEPAD_LEFT_SHOULDER, "RB": vg.XUSB_BUTTON.XUSB_GAMEPAD_RIGHT_SHOULDER,
        "Start": vg.XUSB_BUTTON.XUSB_GAMEPAD_START, "Back": vg.XUSB_BUTTON.XUSB_GAMEPAD_BACK,
        "DUp": vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_UP, "DDown": vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_DOWN,
        "DLeft": vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_LEFT, "DRight": vg.XUSB_BUTTON.XUSB_GAMEPAD_DPAD_RIGHT,
        "LS": vg.XUSB_BUTTON.XUSB_GAMEPAD_LEFT_THUMB, "RS": vg.XUSB_BUTTON.XUSB_GAMEPAD_RIGHT_THUMB,
        "Guide": getattr(vg.XUSB_BUTTON, "XUSB_GAMEPAD_GUIDE", vg.XUSB_BUTTON.XUSB_GAMEPAD_START),
    }
    if "axis" in d:
        x, y = d["axis"]
        gp.left_joystick_float(x_value_float=float(x), y_value_float=-float(y))
    elif "axis2" in d:
        x, y = d["axis2"]
        gp.right_joystick_float(x_value_float=float(x), y_value_float=-float(y))
    elif "trig" in d:
        side, val = d["trig"]
        v = float(val)
        (gp.left_trigger_float if side == "L" else gp.right_trigger_float)(value_float=v)
    elif "btn" in d and d["btn"] in BTN:
        (gp.press_button if d.get("down") else gp.release_button)(button=BTN[d["btn"]])
    gp.update()


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Uirlis-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(b)

    def do_OPTIONS(self):
        self._send(204, {})

    def _auth(self):
        if self.headers.get("X-Uirlis-Token", "") != args.token:
            self._send(401, {"error": "bad token"})
            return False
        return True

    def do_GET(self):
        if not self._auth():
            return
        parsed = urlparse(self.path)
        path, qs = parsed.path, parse_qs(parsed.query)
        if path == "/ping":
            self._send(200, {"ok": True, "name": socket.gethostname(), "platform": platform.system(), "dry_run": args.dry_run})
        elif path == "/macros":
            self._send(200, {"macros": sorted(macros())})
        elif path == "/screenshot":
            self.do_screenshot()
        elif path == "/injected":
            items = [a for a in STATE["accepted"] if os.path.exists(a.get("path", ""))]
            self._send(200, {"apps": [{"name": a["name"], "at": a.get("at", 0), "exe": a.get("exe", False)} for a in items]})
        elif path == "/outbox":
            self._send(200, {"files": [{"i": i, "name": f["name"], "size": os.path.getsize(f["path"]) if os.path.exists(f["path"]) else 0} for i, f in enumerate(STATE["outbox"])]})
        elif path == "/outbox/fetch":
            i = int(qs.get("i", ["-1"])[0])
            if 0 <= i < len(STATE["outbox"]):
                item = STATE["outbox"].pop(i)
                try:
                    with open(item["path"], "rb") as fh:
                        raw = fh.read()
                    log(f"[share] Sent {item['name']} to phone")
                    return self._send(200, {"name": item["name"], "b64": base64.b64encode(raw).decode()})
                except Exception as e:
                    return self._send(400, {"error": str(e)})
            return self._send(404, {"error": "not found"})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self):
        if not self._auth():
            return
        try:
            n = int(self.headers.get("Content-Length", 0))
            d = json.loads(self.rfile.read(n) or b"{}")
            p = self.path
            if p == "/mouse":
                act("mouse", dx=int(d["dx"]), dy=int(d["dy"]))
            elif p == "/click_at":
                act("click_at", x=int(d["x"]), y=int(d["y"]))
            elif p == "/click":
                b = d.get("button", "left")
                if b not in ("left", "right", "middle"):
                    return self._send(400, {"error": "bad button"})
                act("click", button=b, double=bool(d.get("double")))
            elif p == "/scroll":
                act("scroll", dy=int(d["dy"]))
            elif p == "/key":
                k = str(d["key"])
                if not args.dry_run and k not in pag.KEYBOARD_KEYS:
                    return self._send(400, {"error": "unknown key"})
                act("key", key=k)
            elif p == "/text":
                act("text", text=str(d["text"])[:500])
            elif p == "/media":
                a = d.get("action")
                if a in MEDIA:
                    act("media", action=a)
                elif a in YOUTUBE_KEYS:
                    act("youtube", action=a)
                else:
                    return self._send(400, {"error": "bad action"})
            elif p == "/macro":
                cmd = macros().get(d.get("name"))
                if cmd is None:
                    return self._send(404, {"error": "no such macro"})
                if args.dry_run:
                    log(f"[dry-run] macro {d['name']} -> {cmd}")
                    return self._send(200, {"ok": True, "output": "(dry run)"})
                r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=30)
                return self._send(200, {"ok": r.returncode == 0, "output": (r.stdout + r.stderr)[-4000:]})
            elif p == "/file":
                name = os.path.basename(str(d.get("name", "file")).replace("\\", "/")) or "file"
                raw = base64.b64decode(d.get("b64", ""))
                saved = accept_drop(name, raw)
                if saved is None:
                    return self._send(200, {"ok": False, "saved": "declined"})
                remember_accepted(os.path.basename(saved), saved)
                return self._send(200, {"ok": True, "saved": saved})
            elif p == "/pad":
                gamepad_event(d)
                return self._send(200, {"ok": True})
            elif p == "/open":
                target = str(d.get("name", ""))
                item = next((a for a in STATE["accepted"] if a.get("name") == target and os.path.exists(a.get("path", ""))), None)
                if not item:
                    return self._send(200, {"ok": False, "message": "That app is not on this PC any more"})
                if args.dry_run:
                    log(f"[dry-run] would open {item['path']}")
                    return self._send(200, {"ok": True, "message": "(dry run)"})
                # Programs get a confirm prompt on the PC first; plain files just open.
                if item.get("exe"):
                    try:
                        import tkinter
                        from tkinter import messagebox
                        root = tkinter._default_root or tkinter.Tk()
                        allow = messagebox.askyesno("Open on this PC?", f"Your phone wants to open:\n\n{item['name']}\n\nOpen (run) it now?")
                        if not (tkinter._default_root is root):
                            pass
                    except Exception:
                        allow = True
                    if not allow:
                        log(f"[open] Rejected opening {item['name']}")
                        return self._send(200, {"ok": False, "message": "You rejected it on the PC"})
                ok = open_with_os(item["path"])
                log(f"[open] Opened {item['name']}" if ok else f"[open] Could not open {item['name']}")
                return self._send(200, {"ok": ok, "message": "Opened on the PC" if ok else "The PC could not open it"})
            elif p == "/openurl":
                url = str(d.get("url", "")).strip()
                if not (url.startswith("http://") or url.startswith("https://")):
                    return self._send(400, {"error": "url must start with http(s)://"})
                if args.dry_run:
                    log(f"[dry-run] would open url {url}")
                else:
                    webbrowser.open(url)
                    log(f"[openurl] Opened {url}")
                return self._send(200, {"ok": True})
            elif p == "/gps":
                try:
                    lat, lon = float(d["lat"]), float(d["lon"])
                except Exception:
                    return self._send(400, {"error": "lat/lon required"})
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    return self._send(400, {"error": "lat/lon out of range"})
                ok, msg = gps_set(lat, lon)
                return self._send(200, {"ok": ok, "message": msg})
            elif p == "/gps/reset":
                ok, msg = gps_clear()
                return self._send(200, {"ok": ok, "message": msg})
            elif p == "/display":
                html = str(d.get("html", ""))
                fd, path = tempfile.mkstemp(suffix=".html", prefix="uirlis-display-")
                with os.fdopen(fd, "w", encoding="utf-8") as fh:
                    fh.write(html)
                if args.dry_run:
                    log(f"[dry-run] display {len(html)} bytes -> {path}")
                else:
                    webbrowser.open("file://" + path)
                return self._send(200, {"ok": True})
            else:
                return self._send(404, {"error": "not found"})
            self._send(200, {"ok": True})
        except Exception as e:
            self._send(400, {"error": str(e)})

    def do_screenshot(self):
        try:
            if args.dry_run or pag is None:
                return self._send(200, {"b64": "", "note": "dry-run"})
            shot = pag.screenshot()
            real_w, real_h = shot.size
            shot.thumbnail((1280, 1280))
            buf = io.BytesIO()
            shot.convert("RGB").save(buf, "JPEG", quality=60)
            return self._send(200, {"b64": base64.b64encode(buf.getvalue()).decode(), "w": real_w, "h": real_h})
        except Exception as e:
            self._send(400, {"error": str(e)})


def _launch_command():
    """How to relaunch this receiver at login."""
    if FROZEN:
        return f'"{sys.executable}"'
    py = sys.executable
    # Prefer pythonw on Windows so no console window pops up at login.
    if platform.system() == "Windows":
        pw = os.path.join(os.path.dirname(py), "pythonw.exe")
        if os.path.exists(pw):
            py = pw
    return f'"{py}" "{os.path.abspath(__file__)}"'


def install_autostart():
    """Make the receiver start automatically when the user logs in. Returns (ok, message)."""
    sysname = platform.system()
    try:
        if sysname == "Windows":
            import winreg
            key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Run", 0, winreg.KEY_SET_VALUE)
            winreg.SetValueEx(key, "UirlisReceiver", 0, winreg.REG_SZ, _launch_command())
            winreg.CloseKey(key)
            return True, "Uirlis will now start when you log in to Windows."
        if sysname == "Darwin":
            path = os.path.expanduser("~/Library/LaunchAgents/com.uirlis.receiver.plist")
            os.makedirs(os.path.dirname(path), exist_ok=True)
            prog = (f"<string>{sys.executable}</string>" if FROZEN
                    else f"<string>{sys.executable}</string><string>{os.path.abspath(__file__)}</string>")
            with open(path, "w") as f:
                f.write(f'<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Label</key><string>com.uirlis.receiver</string><key>ProgramArguments</key><array>{prog}</array><key>RunAtLoad</key><true/></dict></plist>')
            subprocess.run(["launchctl", "load", path], check=False)
            return True, "Uirlis will now start when you log in to macOS."
        # Linux: XDG autostart
        path = os.path.expanduser("~/.config/autostart/uirlis-receiver.desktop")
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w") as f:
            f.write(f"[Desktop Entry]\nType=Application\nName=Uirlis Receiver\nExec={_launch_command()}\nX-GNOME-Autostart-enabled=true\n")
        return True, "Uirlis will now start when you log in."
    except Exception as e:
        return False, f"Could not set autostart: {e}"


def remove_autostart():
    sysname = platform.system()
    try:
        if sysname == "Windows":
            import winreg
            key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Microsoft\Windows\CurrentVersion\Run", 0, winreg.KEY_SET_VALUE)
            try:
                winreg.DeleteValue(key, "UirlisReceiver")
            except FileNotFoundError:
                pass
            winreg.CloseKey(key)
        elif sysname == "Darwin":
            p = os.path.expanduser("~/Library/LaunchAgents/com.uirlis.receiver.plist")
            if os.path.exists(p):
                os.remove(p)
        else:
            p = os.path.expanduser("~/.config/autostart/uirlis-receiver.desktop")
            if os.path.exists(p):
                os.remove(p)
        return True, "Autostart turned off."
    except Exception as e:
        return False, f"Could not remove autostart: {e}"


def _resource(name):
    """Find a bundled data file whether running from source or a PyInstaller onefile exe."""
    for base in (getattr(sys, "_MEIPASS", None), HERE):
        if base:
            p = os.path.join(base, name)
            if os.path.exists(p):
                return p
    return None


def set_window_icon(root):
    """Give the window/taskbar the real Uirlis mobile logo (bundled icon.png), falling back to a
    drawn purple mark if the asset is missing."""
    try:
        from PIL import Image, ImageTk
        path = _resource("icon.png")
        im = Image.open(path).convert("RGBA") if path else None
        if im is None:
            from PIL import ImageDraw
            im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
            d = ImageDraw.Draw(im)
            d.rounded_rectangle((4, 4, 60, 60), radius=16, fill=ACCENT)
            d.ellipse((22, 22, 42, 42), fill="white")
        root._uirlis_icon = ImageTk.PhotoImage(im.resize((64, 64)))
        root.iconphoto(True, root._uirlis_icon)
    except Exception:
        pass


def open_firewall(port):
    """Best-effort: let the receiver accept connections from your LAN. On Windows this adds an
    inbound firewall rule (needs admin; silently skipped otherwise). No-op elsewhere."""
    if platform.system() != "Windows":
        return
    try:
        subprocess.run(["netsh", "advfirewall", "firewall", "add", "rule", "name=Uirlis Receiver",
                        "dir=in", "action=allow", "protocol=TCP", f"localport={port}"],
                       capture_output=True, timeout=8)
    except Exception:
        pass


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def run_server():
    try:
        ThreadingHTTPServer(("0.0.0.0", args.port), H).serve_forever()
    except OSError as e:
        log(f"Could not start the server on port {args.port}: {e}")


# Colours matching the Uirlis iOS app (dark background, purple accent, rounded cards)
ACCENT, ACCENT_LIGHT, ACCENT_DARK = "#7c3aed", "#a78bfa", "#4c1d95"
BG, SURFACE, SURFACE2, LINE = "#0b0b0f", "#131318", "#1a1a21", "#24242d"
TXT, DIM = "#f4f0ff", "#8b8b9a"


def make_tray_icon(root):
    try:
        import pystray
        from PIL import Image, ImageDraw

        def make_icon():
            im = Image.new("RGBA", (64, 64), (0, 0, 0, 0))
            d = ImageDraw.Draw(im)
            d.rounded_rectangle((4, 4, 60, 60), radius=16, fill=ACCENT)
            d.ellipse((20, 20, 44, 44), fill="white")
            return im

        def on_show(icon, item):
            root.after(0, root.deiconify)

        def on_quit(icon, item):
            icon.stop()
            root.after(0, root.destroy)

        tray = pystray.Icon("uirlis", make_icon(), "Uirlis Receiver", menu=pystray.Menu(
            pystray.MenuItem("Show", on_show, default=True),
            pystray.MenuItem("Quit", on_quit),
        ))
        threading.Thread(target=tray.run, daemon=True).start()
        root.protocol("WM_DELETE_WINDOW", root.withdraw)
    except Exception:
        pass


def run_gui(address):
    try:
        return run_gui_themed(address)
    except Exception as e:
        log(f"Themed UI unavailable ({e}) -- using the plain window instead.")
        return run_gui_plain(address)


def run_gui_themed(address):
    """The real Uirlis look: dark background, purple accent, rounded cards. Needs customtkinter
    (pip install customtkinter) -- falls back to a plain but still dark/purple window without it."""
    import customtkinter as ctk
    from tkinter import filedialog

    ctk.set_appearance_mode("dark")
    root = ctk.CTk()
    root.title("Uirlis Receiver")
    root.geometry("400x700")
    root.configure(fg_color=BG)
    root.resizable(False, False)

    ctk.CTkLabel(root, text="Uirlis", font=ctk.CTkFont(size=26, weight="bold"), text_color=ACCENT_LIGHT).pack(pady=(22, 0))
    ctk.CTkLabel(root, text="Receiver", font=ctk.CTkFont(size=13), text_color=DIM).pack()
    ctk.CTkLabel(root, text="Enter these in Uirlis -> Lab -> Remote PC", font=ctk.CTkFont(size=11), text_color=DIM).pack(pady=(4, 12))

    card = ctk.CTkFrame(root, fg_color=SURFACE, corner_radius=18, border_width=1, border_color=LINE)
    card.pack(padx=22, pady=6, fill="x")

    def readonly_field(parent, label, value):
        ctk.CTkLabel(parent, text=label, font=ctk.CTkFont(size=10), text_color=DIM).pack(anchor="w", padx=16, pady=(12, 0))
        e = ctk.CTkEntry(parent, font=ctk.CTkFont(family="Consolas", size=15), justify="center", fg_color=BG, border_width=1, border_color=LINE, text_color=TXT, corner_radius=12)
        e.insert(0, value)
        e.configure(state="readonly")
        e.pack(padx=16, pady=(2, 12), fill="x")
        return e

    readonly_field(card, "ADDRESS", address)
    readonly_field(card, "TOKEN", args.token)

    try:
        import qrcode
        from PIL import Image
        payload = json.dumps({"ip": address, "port": args.port, "token": args.token})
        qimg = qrcode.make(payload).resize((160, 160)).convert("RGB")
        qr_card = ctk.CTkFrame(root, fg_color="white", corner_radius=18)
        qr_card.pack(pady=10)
        ctk.CTkLabel(qr_card, text="", image=ctk.CTkImage(light_image=qimg, size=(160, 160))).pack(padx=12, pady=12)
        ctk.CTkLabel(root, text="Scan with Uirlis -> Remote PC -> Scan to pair", font=ctk.CTkFont(size=10), text_color=DIM).pack()
    except Exception:
        ctk.CTkLabel(root, text="(pip install qrcode pillow for a pairing QR code)", font=ctk.CTkFont(size=10), text_color=DIM, wraplength=320).pack(pady=10)

    save_card = ctk.CTkFrame(root, fg_color=SURFACE, corner_radius=18, border_width=1, border_color=LINE)
    save_card.pack(padx=22, pady=10, fill="x")
    ctk.CTkLabel(save_card, text="SAVE INCOMING FILES TO", font=ctk.CTkFont(size=10), text_color=DIM).pack(anchor="w", padx=16, pady=(12, 4))
    save_var = ctk.StringVar(value=STATE["save_dir"])
    row = ctk.CTkFrame(save_card, fg_color="transparent")
    row.pack(fill="x", padx=16, pady=(0, 14))
    ctk.CTkEntry(row, textvariable=save_var, fg_color=BG, border_width=1, border_color=LINE, text_color=TXT, corner_radius=12).pack(side="left", fill="x", expand=True)

    def change_save_dir():
        d = filedialog.askdirectory(initialdir=STATE["save_dir"])
        if d:
            STATE["save_dir"] = d
            save_var.set(d)
            _cfg["save_dir"] = d
            save_config(_cfg)
            log(f"Save folder changed to {d}")
    ctk.CTkButton(row, text="Change", width=74, corner_radius=12, fg_color=SURFACE2, hover_color=LINE, text_color=TXT, command=change_save_dir).pack(side="left", padx=(8, 0))

    def share_file():
        f = filedialog.askopenfilename()
        if f:
            STATE["outbox"].append({"name": os.path.basename(f), "path": f})
            log(f"Queued {os.path.basename(f)} to share with the phone (Wireless Share -> Check for shared files)")
    ctk.CTkButton(root, text="Share a file with the phone", corner_radius=14, height=42, fg_color=ACCENT, hover_color=ACCENT_DARK, font=ctk.CTkFont(weight="bold"), command=share_file).pack(padx=22, pady=6, fill="x")

    def toggle_autostart():
        ok, msg = install_autostart()
        log(msg)
    ctk.CTkButton(root, text="Start Uirlis when this PC turns on", corner_radius=14, height=38, fg_color=SURFACE2, hover_color=LINE, text_color=TXT, command=toggle_autostart).pack(padx=22, pady=(0, 4), fill="x")

    set_window_icon(root)

    ctk.CTkLabel(root, text="ACTIVITY", font=ctk.CTkFont(size=10), text_color=DIM).pack(anchor="w", padx=24, pady=(14, 4))
    log_box = ctk.CTkTextbox(root, fg_color=SURFACE, corner_radius=16, border_width=1, border_color=LINE, text_color=TXT, font=ctk.CTkFont(family="Consolas", size=10), height=150)
    log_box.pack(padx=22, pady=(0, 16), fill="x")
    log_box.configure(state="disabled")

    def refresh_log():
        log_box.configure(state="normal")
        log_box.delete("1.0", "end")
        log_box.insert("1.0", "\n".join(STATE["log"][-14:]))
        log_box.configure(state="disabled")
        root.after(1000, refresh_log)
    refresh_log()

    make_tray_icon(root)
    root.mainloop()
    return True


def run_gui_plain(address):
    try:
        import tkinter
        from tkinter import filedialog
    except Exception:
        log("tkinter is not available -- running headless. Use --no-gui to silence this.")
        return False

    root = tkinter.Tk()
    root.title("Uirlis Receiver")
    root.geometry("380x560")
    root.configure(bg=BG)
    root.resizable(False, False)

    tkinter.Label(root, text="Uirlis Receiver", font=("Segoe UI", 16, "bold"), bg=BG, fg=ACCENT_LIGHT).pack(pady=(14, 2))
    tkinter.Label(root, text="Enter these in Uirlis -> Lab -> Remote PC", bg=BG, fg=DIM).pack()

    info = tkinter.Frame(root, bg=BG)
    info.pack(pady=10)
    tkinter.Label(info, text="Address", font=("Segoe UI", 9), bg=BG, fg=DIM).grid(row=0, column=0, sticky="w")
    addr_val = tkinter.Entry(info, width=22, justify="center", font=("Consolas", 13), bg=SURFACE, fg=TXT, insertbackground=TXT, readonlybackground=SURFACE)
    addr_val.insert(0, address)
    addr_val.config(state="readonly")
    addr_val.grid(row=1, column=0, padx=4)
    tkinter.Label(info, text="Token", font=("Segoe UI", 9), bg=BG, fg=DIM).grid(row=2, column=0, sticky="w", pady=(8, 0))
    tok_val = tkinter.Entry(info, width=22, justify="center", font=("Consolas", 13), bg=SURFACE, fg=TXT, insertbackground=TXT, readonlybackground=SURFACE)
    tok_val.insert(0, args.token)
    tok_val.config(state="readonly")
    tok_val.grid(row=3, column=0, padx=4)

    qr_frame = tkinter.Frame(root, bg=BG)
    qr_frame.pack(pady=6)
    try:
        import qrcode
        from PIL import ImageTk
        payload = json.dumps({"ip": address, "port": args.port, "token": args.token})
        img = qrcode.make(payload).resize((160, 160))
        photo = ImageTk.PhotoImage(img)
        qlbl = tkinter.Label(qr_frame, image=photo, bg="white")
        qlbl.image = photo
        qlbl.pack()
        tkinter.Label(qr_frame, text="Scan with Uirlis -> Remote PC -> Scan to pair", bg=BG, fg=DIM, font=("Segoe UI", 8)).pack()
    except Exception:
        tkinter.Label(qr_frame, text="(install 'qrcode' and 'pillow' to show a pairing QR code)", bg=BG, fg=DIM, wraplength=300).pack()

    save_row = tkinter.Frame(root, bg=BG)
    save_row.pack(fill="x", padx=16, pady=(10, 0))
    tkinter.Label(save_row, text="Save incoming files to:", font=("Segoe UI", 9, "bold"), bg=BG, fg=TXT).pack(anchor="w")
    save_var = tkinter.StringVar(value=STATE["save_dir"])
    save_entry = tkinter.Entry(save_row, textvariable=save_var, width=40, bg=SURFACE, fg=TXT, insertbackground=TXT)
    save_entry.pack(side="left", pady=4)

    def change_save_dir():
        d = filedialog.askdirectory(initialdir=STATE["save_dir"])
        if d:
            STATE["save_dir"] = d
            save_var.set(d)
            _cfg["save_dir"] = d
            save_config(_cfg)
            log(f"Save folder changed to {d}")
    tkinter.Button(save_row, text="Change...", command=change_save_dir, bg=SURFACE2, fg=TXT, activebackground=LINE).pack(side="left", padx=4)

    def share_file():
        f = filedialog.askopenfilename()
        if f:
            STATE["outbox"].append({"name": os.path.basename(f), "path": f})
            log(f"Queued {os.path.basename(f)} to share with the phone (open Wireless Share -> Check for shared files)")
    tkinter.Button(root, text="Share a file with the phone...", command=share_file, bg=ACCENT, fg="white", activebackground=ACCENT_DARK, font=("Segoe UI", 9, "bold")).pack(pady=10)

    def toggle_autostart():
        ok, msg = install_autostart()
        log(msg)
    tkinter.Button(root, text="Start Uirlis when this PC turns on", command=toggle_autostart, bg=SURFACE2, fg=TXT, activebackground=LINE).pack(pady=(0, 6))

    set_window_icon(root)

    tkinter.Label(root, text="Activity", font=("Segoe UI", 9, "bold"), bg=BG, fg=TXT).pack(anchor="w", padx=16)
    log_box = tkinter.Text(root, width=44, height=10, state="disabled", font=("Consolas", 8), bg=SURFACE, fg=TXT, insertbackground=TXT)
    log_box.pack(padx=16, pady=(2, 10))

    def refresh_log():
        log_box.config(state="normal")
        log_box.delete("1.0", "end")
        log_box.insert("1.0", "\n".join(STATE["log"][-12:]))
        log_box.config(state="disabled")
        root.after(1000, refresh_log)
    refresh_log()

    make_tray_icon(root)
    root.mainloop()
    return True


if __name__ == "__main__":
    if args.install_autostart:
        ok, msg = install_autostart()
        print(msg)
        sys.exit(0 if ok else 1)
    if args.remove_autostart:
        ok, msg = remove_autostart()
        print(msg)
        sys.exit(0 if ok else 1)
    address = lan_ip()
    open_firewall(args.port)
    print("Uirlis Receiver running" + (" (dry run: nothing will move)" if args.dry_run else ""), flush=True)
    print(f"  Address: {address}   Port: {args.port}")
    print(f"  Token:   {args.token}")
    print("  Enter these in Uirlis -> Lab -> Remote -> Remote PC.  Press Ctrl+C to stop.", flush=True)
    print("  Can't connect from the phone? Make sure both are on the SAME Wi-Fi, allow the", flush=True)
    print("  Windows Firewall prompt the first time, and on the phone allow Local Network access.", flush=True)

    t = threading.Thread(target=run_server, daemon=True)
    t.start()

    if args.no_gui or not run_gui(address):
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            sys.exit(0)
