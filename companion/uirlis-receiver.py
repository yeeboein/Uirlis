#!/usr/bin/env python3
"""Uirlis Receiver: lets the Uirlis iPhone app control this computer over your Wi-Fi.

  pip install pyautogui
  python uirlis-receiver.py

It prints an address and a token. Enter both in Uirlis (Lab -> Remote -> Trackpad).
- Listens on your local network only, and every request needs the token.
- Mouse, keyboard and media keys: yes. Running programs: ONLY the macros you list in macros.json.
- Try it without moving anything:  python uirlis-receiver.py --dry-run
"""
import argparse, json, os, platform, secrets, socket, subprocess, sys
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
            else:
                return self._send(404, {"error": "not found"})
            self._send(200, {"ok": True})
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
