#!/usr/bin/env python3
"""Heal Alder's provider 400 by resetting its model/effort.

Run from a normal shell on the office host (not from inside an OpenCode agent):
    python3 /home/isomux/bin/alder-fix.py            # dry run: show what it would send
    python3 /home/isomux/bin/alder-fix.py --apply    # send the PATCH

It talks to the office API over the Unix socket. From an OpenCode agent the
route is allowlisted off (403); from the host shell it works.
"""
import json, os, socket, sys, urllib.request

AGENT = "agent-1788628832205-49gj"          # Alder
BODY  = {"model": "opencode/deepseek-v4.1-flash", "effort": None}
SOCKS = ["/home/isomux/.isomux/admin.sock",
         "/home/isomux/.isomux/opencode/authority/authority.sock"]

def call(sock_path, method, path, body=None, token=None):
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.connect(sock_path)
    payload = json.dumps(body).encode() if body is not None else b""
    req = (f"{method} {path} HTTP/1.1\r\nHost: isomux\r\n"
           f"Content-Type: application/json\r\nContent-Length: {len(payload)}\r\n"
           f"Connection: close\r\n")
    if token:
        req += f"X-Isomux-Turn: {token}\r\n"
    req += "\r\n"
    s.sendall(req.encode() + payload)
    data = b""
    while True:
        chunk = s.recv(65536)
        if not chunk:
            break
        data += chunk
    s.close()
    head, _, resp = data.partition(b"\r\n\r\n")
    status = head.split(b"\r\n", 1)[0].decode(errors="replace")
    return status, resp.decode(errors="replace")

def main():
    apply = "--apply" in sys.argv
    token = os.environ.get("ISOMUX_TURN")
    print(f"target : {AGENT}")
    print(f"body   : {json.dumps(BODY)}")
    if not apply:
        print("dry run — add --apply to send")
        return 0
    ok = False
    for sock_path in SOCKS:
        if not os.path.exists(sock_path):
            continue
        try:
            status, resp = call(sock_path, "PATCH", f"/api/agents/{AGENT}", BODY, token)
        except Exception as exc:
            print(f"{sock_path}: {exc}")
            continue
        print(f"{sock_path}: {status}")
        print(resp[:400])
        if status.startswith("HTTP/1.1 2"):
            ok = True
            break
    return 0 if ok else 1

if __name__ == "__main__":
    sys.exit(main())
