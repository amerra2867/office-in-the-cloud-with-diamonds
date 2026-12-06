#!/usr/bin/env python3
"""totp.py — derive a TOTP code from a stored seed, so no one has to ask the member.

  totp.py <file> [--field secret]     e.g. totp.py identities/gmail.json
  totp.py --secret "<base32>"         (a literal seed; avoid shell history)

The seed is read with ALL whitespace stripped: Google shows seeds in groups of four
("abcd efgh ...") and a decoder that keeps the spaces silently produces wrong codes.
The code is printed alone on stdout so a caller can pipe it; nothing is logged.
"""
import base64
import hashlib
import hmac
import json
import struct
import sys
import time


def code(secret: str, at: float | None = None) -> str:
    seed = "".join(secret.split()).upper().rstrip("=")
    key = base64.b32decode(seed + "=" * ((8 - len(seed) % 8) % 8))
    counter = int((time.time() if at is None else at) // 30)
    digest = hmac.new(key, struct.pack(">Q", counter), hashlib.sha1).digest()
    offset = digest[-1] & 0x0F
    value = struct.unpack(">I", digest[offset : offset + 4])[0] & 0x7FFFFFFF
    return str(value % 1_000_000).zfill(6)


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__.strip())
        return 2
    if args[0] == "--secret":
        if len(args) < 2:
            return 2
        print(code(args[1]))
        return 0
    path = args[0]
    field = "secret"
    if "--field" in args:
        field = args[args.index("--field") + 1]
    with open(path) as handle:
        seed = json.load(handle).get(field)
    if not seed:
        print(f"no {field!r} in {path}", file=sys.stderr)
        return 1
    print(code(seed))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
