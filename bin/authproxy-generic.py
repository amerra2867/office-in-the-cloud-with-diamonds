#!/usr/bin/env python3
"""authproxy-generic.py — local proxy that adds an upstream proxy's credentials.

  authproxy-generic.py --upstream /home/isomux/identities/voidmob-proxy.json --listen 8896

Same behavior as authproxy.py; upstream JSON needs host, port, username, password.
"""
import base64
import json
import socket
import sys
import threading

UPSTREAM = None
LISTEN = 8896
if "--upstream" in sys.argv:
    UPSTREAM = json.load(open(sys.argv[sys.argv.index("--upstream") + 1]))
else:
    UPSTREAM = json.load(open("/home/isomux/identities/nodemaven.json"))
if "--listen" in sys.argv:
    LISTEN = int(sys.argv[sys.argv.index("--listen") + 1])

HOST = UPSTREAM["host"]
PORT = UPSTREAM["ports"]["http"] if "ports" in UPSTREAM else UPSTREAM["port"]
AUTH = base64.b64encode(f"{UPSTREAM['username']}:{UPSTREAM['password']}".encode()).decode()


def pipe(a, b):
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


def handle(client):
    upstream = None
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
            lines = head.split(b"\r\n")
            lines.insert(1, f"Proxy-Authorization: Basic {AUTH}".encode())
            upstream.sendall(b"\r\n".join(lines))
        threading.Thread(target=pipe, args=(client, upstream), daemon=True).start()
        threading.Thread(target=pipe, args=(upstream, client), daemon=True).start()
    except OSError:
        try:
            client.close()
        except OSError:
            pass


def main():
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind(("127.0.0.1", LISTEN))
    server.listen(100)
    print(f"authproxy-generic on 127.0.0.1:{LISTEN} -> {HOST}:{PORT}", flush=True)
    while True:
        client, _ = server.accept()
        threading.Thread(target=handle, args=(client,), daemon=True).start()


if __name__ == "__main__":
    main()
