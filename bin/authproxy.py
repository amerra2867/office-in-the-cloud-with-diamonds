#!/usr/bin/env python3
"""authproxy.py — a local HTTP proxy that adds a parent proxy's credentials.

Chrome cannot send Proxy-Authorization for an upstream proxy from the command
line, and our residential proxy needs it. Run this, point Chrome at
http://127.0.0.1:8899, and every CONNECT is forwarded to the parent with the
credentials attached.

  authproxy.py [--listen 8899]
"""
import base64
import json
import socket
import sys
import threading

UPSTREAM = json.load(open("/home/isomux/identities/nodemaven.json"))
HOST = UPSTREAM["host"]
PORT = UPSTREAM["ports"]["http"]
import os
USER = UPSTREAM["username"]
if os.environ.get("NM_SID"):
    import re
    USER = re.sub(r"sid-[a-z0-9]+", os.environ["NM_SID"], USER)
AUTH = base64.b64encode(f"{USER}:{UPSTREAM['password']}".encode()).decode()
LISTEN = int(sys.argv[sys.argv.index("--listen") + 1]) if "--listen" in sys.argv else 8899


def pipe(a: socket.socket, b: socket.socket) -> None:
    try:
        while True:
            data = a.recv(65536)
            if not data:
                break
            b.sendall(data)
    except OSError:
        pass
    finally:
        try:
            b.shutdown(socket.SHUT_WR)
        except OSError:
            pass


def handle(client: socket.socket) -> None:
    try:
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = client.recv(4096)
            if not chunk:
                return
            head += chunk
        first = head.split(b"\r\n", 1)[0].decode(errors="ignore")
        method, target, _ = (first.split(" ") + ["", "", ""])[:3]
        upstream = socket.create_connection((HOST, PORT), timeout=30)
        if method.upper() == "CONNECT":
            request = (
                f"CONNECT {target} HTTP/1.1\r\nHost: {target}\r\n"
                f"Proxy-Authorization: Basic {AUTH}\r\n\r\n"
            )
            upstream.sendall(request.encode())
            reply = b""
            while b"\r\n\r\n" not in reply:
                chunk = upstream.recv(4096)
                if not chunk:
                    return
                reply += chunk
            if b" 200 " not in reply.split(b"\r\n", 1)[0]:
                client.sendall(b"HTTP/1.1 502 Bad Gateway\r\n\r\n")
                return
            client.sendall(b"HTTP/1.1 200 Connection Established\r\n\r\n")
            rest = reply.split(b"\r\n\r\n", 1)[1]
            if rest:
                client.sendall(rest)
        else:
            # Plain HTTP through a proxy: forward the absolute-URI request.
            lines = head.split(b"\r\n")
            lines.insert(1, f"Proxy-Authorization: Basic {AUTH}".encode())
            upstream.sendall(b"\r\n".join(lines))
        threading.Thread(target=pipe, args=(client, upstream), daemon=True).start()
        pipe(upstream, client)
    except OSError:
        pass
    finally:
        try:
            client.close()
        except OSError:
            pass


def main() -> None:
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", LISTEN))
    server.listen(64)
    print(f"authproxy on 127.0.0.1:{LISTEN} -> {HOST}:{PORT}", flush=True)
    while True:
        client, _ = server.accept()
        threading.Thread(target=handle, args=(client,), daemon=True).start()


if __name__ == "__main__":
    main()
