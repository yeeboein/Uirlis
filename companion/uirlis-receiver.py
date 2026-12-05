#!/usr/bin/env python3
"""Uirlis Receiver: lets the Uirlis iPhone app control this computer over your Wi-Fi.

  pip install pyautogui            # mouse, keyboard, media, screen view
  pip install vgamepad            # optional: use the phone as a game controller (Windows)
  python uirlis-receiver.py

It prints an address and a token. Enter both in Uirlis (Lab -> Remote -> Remote PC).
- Listens on your local network only, and every request needs the token.
- Mouse / keyboard / media / clicker / controller, screen view, and "display on screen" (opens a
  page fullscreen in your browser, for signage). Incoming files pop up an Accept prompt before saving
  to the Uirlis-Received folder. Running programs: ONLY the macros you list in macros.json.
- Try it without touching anything:  python uirlis-receiver.py --dry-run
"""
import argparse, base64, json, os, platform, secrets, socket, subprocess, sys, tempfile, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ap = argparse.ArgumentParser()
ap.add_argument("--port", type=int, default=8765)
ap.add_argument("--token", default=os.environ.get("UIRLIS_TOKEN") or secrets.token_hex(3))
ap.add_argument("--dry-run", action="store_true", help="print actions instead of performing them")
args = ap.parse_args()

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

HERE = os.path.dirname(os.path.abspath(__file__))
MEDIA = {"play": "playpause", "next": "nexttrack", "prev": "prevtrack", "volup": "volumeup", "voldown": "volumedown", "mute": "volumemute"}


def macros():
    try:
        with open(os.path.join(HERE, "macros.json"), encoding="utf-8") as f:
            return {m["name"]: m["command"] for m in json.load(f)}
    except Exception:
        return {}


def act(name, **kw):
    if args.dry_run:
        print("[dry-run]", name, kw, flush=True)
        return
    if name == "mouse":
        pag.moveRel(kw["dx"], kw["dy"], duration=0)
    elif name == "click":
        pag.click(button=kw.get("button", "left"), clicks=2 if kw.get("double") else 1)
    elif name == "scroll":
        pag.scroll(int(kw["dy"]) * 40)
    elif name == "key":
        pag.press(kw["key"])
    elif name == "text":
        pag.write(kw["text"], interval=0.005)
    elif name == "media":
        pag.press(MEDIA[kw["action"]])


def accept_drop(name, size):
    """Ask the person at the computer to accept an incoming file. Returns True to save it."""
    if args.dry_run:
        print(f"[dry-run] would ask to accept {name} ({size} bytes)", flush=True)
        return True
    try:
        import tkinter
        from tkinter import messagebox
        root = tkinter.Tk()
        root.withdraw()
        root.attributes("-topmost", True)
        ok = messagebox.askyesno("Uirlis drop", f"Your phone wants to send:\n\n{name}  ({size} bytes)\n\nSave it to the Uirlis-Received folder?")
        root.destroy()
        return bool(ok)
    except Exception:
        # No GUI available: accept but make it loud in the console.
        print(f"[file] ACCEPTING {name} ({size} bytes) — no desktop dialog available", flush=True)
        return True


_PAD = {"obj": None, "loaded": False}


def gamepad_event(d):
    if args.dry_run:
        print("[dry-run] pad", d, flush=True)
        return
    if not _PAD["loaded"]:
        _PAD["loaded"] = True
        try:
            import vgamepad
            _PAD["obj"] = vgamepad.VX360Gamepad()
            _PAD["lib"] = vgamepad
        except Exception:
            print("vgamepad not installed (pip install vgamepad, Windows only) — controller disabled.", flush=True)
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
    }
    if "axis" in d:
        x, y = d["axis"]
        gp.left_joystick_float(x_value_float=float(x), y_value_float=-float(y))
    elif "axis2" in d:
        x, y = d["axis2"]
        gp.right_joystick_float(x_value_float=float(x), y_value_float=-float(y))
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
        if self.path == "/ping":
            self._send(200, {"ok": True, "name": socket.gethostname(), "platform": platform.system(), "dry_run": args.dry_run})
        elif self.path == "/macros":
            self._send(200, {"macros": sorted(macros())})
        elif self.path == "/screenshot":
            self.do_screenshot()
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
                if d.get("action") not in MEDIA:
                    return self._send(400, {"error": "bad action"})
                act("media", action=d["action"])
            elif p == "/macro":
                cmd = macros().get(d.get("name"))
                if cmd is None:
                    return self._send(404, {"error": "no such macro"})
                if args.dry_run:
                    print("[dry-run] macro", d["name"], "->", cmd, flush=True)
                    return self._send(200, {"ok": True, "output": "(dry run)"})
                r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=30)
                return self._send(200, {"ok": r.returncode == 0, "output": (r.stdout + r.stderr)[-4000:]})
            elif p == "/file":
                # A file sent from the phone. Ask the user to accept, then drop it in Uirlis-Received.
                name = os.path.basename(str(d.get("name", "file")).replace("\\", "/")) or "file"
                raw = base64.b64decode(d.get("b64", ""))
                if not accept_drop(name, len(raw)):
                    return self._send(200, {"ok": False, "saved": "declined"})
                folder = os.path.join(HERE, "Uirlis-Received")
                os.makedirs(folder, exist_ok=True)
                dest = os.path.join(folder, name)
                if not args.dry_run:
                    with open(dest, "wb") as fh:
                        fh.write(raw)
                print(f"[file] received {name} ({len(raw)} bytes)", flush=True)
                return self._send(200, {"ok": True, "saved": dest})
            elif p == "/pad":
                gamepad_event(d)
                return self._send(200, {"ok": True})
            elif p == "/display":
                html = str(d.get("html", ""))
                fd, path = tempfile.mkstemp(suffix=".html", prefix="uirlis-display-")
                with os.fdopen(fd, "w", encoding="utf-8") as fh:
                    fh.write(html)
                if args.dry_run:
                    print("[dry-run] display", len(html), "bytes ->", path, flush=True)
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
            import io as _io
            shot = pag.screenshot()
            shot.thumbnail((1280, 1280))
            buf = _io.BytesIO()
            shot.convert("RGB").save(buf, "JPEG", quality=60)
            return self._send(200, {"b64": base64.b64encode(buf.getvalue()).decode()})
        except Exception as e:
            self._send(400, {"error": str(e)})


def lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


if __name__ == "__main__":
    print("Uirlis Receiver running" + (" (dry run: nothing will move)" if args.dry_run else ""), flush=True)
    print(f"  Address: {lan_ip()}   Port: {args.port}")
    print(f"  Token:   {args.token}")
    print("  Enter these in Uirlis -> Lab -> Remote -> Trackpad.  Press Ctrl+C to stop.", flush=True)
    try:
        ThreadingHTTPServer(("0.0.0.0", args.port), H).serve_forever()
    except KeyboardInterrupt:
        sys.exit(0)
