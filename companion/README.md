# Uirlis Receiver

A small program for your computer so the Uirlis iPhone app can act as its mouse, keyboard, presentation clicker and media remote.

1. Install Python 3, then run: `pip install pyautogui`
2. Run: `python uirlis-receiver.py` (add `--dry-run` to test without moving anything)
3. It prints an **address** and a **token**. Enter both in Uirlis under Lab, Remote, Trackpad.

Your phone and computer must be on the same Wi-Fi. If Windows asks, allow Python through the firewall on private networks.

**Safety:** every request needs the token. Mouse, keyboard and media keys work. The only programs it will run are the named macros in `macros.json` that you wrote yourself.
