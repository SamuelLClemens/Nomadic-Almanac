#!/usr/bin/env python3
"""Regenerate asset-manifest.json from the files the service worker precaches.

The service worker reads the manifest's `version` (a hash of all file hashes) as its cache
name, so any content change ships to returning users automatically. Never bump by hand.
"""
import hashlib, json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDE = ["index.html", "css", "js", "data", "manifest.webmanifest", "icons"]
EXCLUDE_SUFFIX = {".map", ".DS_Store"}

def files():
    for item in INCLUDE:
        p = ROOT / item
        if p.is_file():
            yield p
        elif p.is_dir():
            yield from (f for f in sorted(p.rglob("*")) if f.is_file() and f.suffix not in EXCLUDE_SUFFIX)

hashes = {str(f.relative_to(ROOT)): hashlib.sha256(f.read_bytes()).hexdigest()[:12] for f in files()}
version = hashlib.sha256("".join(f"{k}{v}" for k, v in sorted(hashes.items())).encode()).hexdigest()[:10]
(ROOT / "asset-manifest.json").write_text(json.dumps({"version": version, "files": hashes}, indent=1) + "\n")
print(f"asset-manifest.json: {len(hashes)} files, version {version}")
