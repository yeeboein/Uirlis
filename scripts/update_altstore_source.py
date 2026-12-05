#!/usr/bin/env python3
"""Point altstore-source.json at the release being published. Run by build-ipa.yml.
Reads UIRLIS_TAG, UIRLIS_SIZE, UIRLIS_DATE from the environment."""
import json
import os

tag = os.environ["UIRLIS_TAG"]
size = int(os.environ.get("UIRLIS_SIZE", "0"))
today = os.environ.get("UIRLIS_DATE", "")
ver = tag.lstrip("v")

with open("altstore-source.json") as f:
    src = json.load(f)

app = src["apps"][0]
entry = {
    "version": ver,
    "date": today,
    "localizedDescription": "See the release notes.",
    "downloadURL": "https://github.com/yeeboein/Uirlis/releases/download/%s/Uirlis.ipa" % tag,
    "size": size,
    "minOSVersion": "14.0",
}
app["versions"] = [entry] + [x for x in app.get("versions", []) if x.get("version") != ver]

with open("altstore-source.json", "w") as f:
    json.dump(src, f, indent=2)

print("Updated altstore-source.json to", ver)
