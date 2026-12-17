#!/usr/bin/env python3
"""Restore a gzip JSON RTDB backup into a LOCAL Firebase RTDB Emulator only.

This tool intentionally has no configurable host, URL, token, or production mode.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

EMULATOR_URL = "http://127.0.0.1:9000/.json?ns=demo-deadheat-restore"
CONFIRM_FLAG = "--confirm-local-emulator"


def request_json(method: str, payload=None):
    data = None
    headers = {"Accept": "application/json"}
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        headers["Content-Type"] = "application/json"
    req = urllib.request.Request(EMULATOR_URL, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=60) as response:
        raw = response.read()
        if not raw:
            return None
        return json.loads(raw.decode("utf-8"))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Restore a gzip JSON backup to 127.0.0.1 Firebase RTDB Emulator only."
    )
    parser.add_argument("archive", type=Path, help="Path to .json.gz backup archive")
    parser.add_argument(
        CONFIRM_FLAG,
        action="store_true",
        help="Required explicit confirmation that the local emulator is running.",
    )
    args = parser.parse_args()

    if not args.confirm_local_emulator:
        parser.error(f"Required safety flag missing: {CONFIRM_FLAG}")
    if not args.archive.is_file():
        print(f"ERROR: archive not found: {args.archive}", file=sys.stderr)
        return 2

    try:
        archive_bytes = args.archive.read_bytes()
        with gzip.open(args.archive, "rt", encoding="utf-8") as handle:
            source = json.load(handle)
    except Exception as exc:
        print(f"ERROR: cannot read gzip JSON archive: {exc}", file=sys.stderr)
        return 2

    archive_sha = hashlib.sha256(archive_bytes).hexdigest()
    print(f"Archive: {args.archive}")
    print(f"Archive SHA-256: {archive_sha}")
    print("Target: LOCAL emulator 127.0.0.1:9000 (demo-deadheat-restore)")
    print("Uploading full JSON tree to the isolated emulator...")

    try:
        request_json("PUT", source)
        restored = request_json("GET")
    except urllib.error.URLError as exc:
        print(f"ERROR: local emulator request failed: {exc}", file=sys.stderr)
        return 3
    except Exception as exc:
        print(f"ERROR: emulator restore/readback failed: {exc}", file=sys.stderr)
        return 3

    if restored != source:
        print("RESTORE TEST FAILED: read-back JSON differs from archive.", file=sys.stderr)
        return 4

    print("Read-back JSON matches the source archive.")
    print("RESTORE TEST PASSED")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
