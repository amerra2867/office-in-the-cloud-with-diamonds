#!/usr/bin/env python3
"""Mint an OAuth token for a GotoSocial account through the authorize flow.

Usage: gs_token.py <username> <password> <out.json> <scopes>

Starts the authorize flow unauthenticated so GotoSocial puts redirect_uri in the
session, signs in, approves the consent form, exchanges the code, and writes
{client_id, client_secret, access_token, scopes, account} to out.json (0600).
Prints no secrets.
"""
import json
import os
import re
import subprocess
import sys
import urllib.parse

HOST = "https://bar.rowanhexen.com"
JAR = "/tmp/gs_token_jar.txt"


def curl(args, out_file):
    r = subprocess.run(["curl", "-sS", "-o", out_file, "-D", "/tmp/gs_hdr.txt",
                        "-w", "%{http_code}"] + args, capture_output=True, text=True)
    hdr = open("/tmp/gs_hdr.txt", errors="replace").read()
    loc = ""
    for line in hdr.splitlines():
        if line.lower().startswith("location:"):
            loc = line.split(":", 1)[1].strip()
    return r.stdout.strip(), loc, hdr


def main():
    user, password, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
    scopes = sys.argv[4] if len(sys.argv) > 4 else "read write admin push"
    try:
        os.remove(JAR)
    except FileNotFoundError:
        pass

    app = json.load(open("/tmp/gs_app.json"))
    q = urllib.parse.urlencode({
        "client_id": app["client_id"], "redirect_uri": "urn:ietf:wg:oauth:2.0:oob",
        "response_type": "code", "scope": scopes,
    })
    auth_url = HOST + "/oauth/authorize?" + q

    code, loc, _ = curl(["-c", JAR, auth_url], "/tmp/gs_s1.html")
    print("step1", code, loc[:60])
    if "/auth/sign_in" not in loc:
        print("unexpected step1 location"); return 1

    code, loc, _ = curl(["-c", JAR, "-b", JAR, "-X", "POST", HOST + "/auth/sign_in",
                         "--data-binary", urllib.parse.urlencode({"username": user, "password": password})],
                        "/tmp/gs_s2.html")
    print("step2", code, loc[:60])
    if code not in ("302", "303"):
        print("login failed"); return 1

    # consent page
    code, loc, _ = curl(["-c", JAR, "-b", JAR, HOST + loc], "/tmp/gs_s3.html") if loc.startswith("/") \
        else curl(["-c", JAR, "-b", JAR, loc], "/tmp/gs_s3.html")
    print("step3", code)
    h = open("/tmp/gs_s3.html", errors="replace").read()
    if 'name="authenticity_token"' in h or "<form" in h:
        form = re.search(r'<form[^>]*action="([^"]*)"[^>]*>', h)
        action = form.group(1) if form else "/oauth/authorize"
        fields = {}
        for m in re.finditer(r'<input[^>]*name="([^"]+)"[^>]*value="([^"]*)"', h):
            fields[m.group(1)] = m.group(2)
        for m in re.finditer(r'<input[^>]*value="([^"]*)"[^>]*name="([^"]+)"', h):
            fields.setdefault(m.group(2), m.group(1))
        # hidden inputs without value attr default empty
        for m in re.finditer(r'<input[^>]*name="([^"]+)"[^>]*>', h):
            fields.setdefault(m.group(1), "")
        code, loc, _ = curl(["-c", JAR, "-b", JAR, "-X", "POST", HOST + action,
                             "--data-binary", urllib.parse.urlencode(fields)], "/tmp/gs_s4.html")
        print("step4", code, loc[:80])
    else:
        loc = ""

    m = re.search(r"[?&]code=([^&]+)", loc or "")
    if not m:
        print("no code in redirect:", (loc or "")[:120])
        return 1
    grant = urllib.parse.unquote(m.group(1))

    code, loc, _ = curl(["-X", "POST", HOST + "/oauth/token",
                         "--data-binary", urllib.parse.urlencode({
                             "grant_type": "authorization_code", "code": grant,
                             "client_id": app["client_id"], "client_secret": app["client_secret"],
                             "redirect_uri": "urn:ietf:wg:oauth:2.0:oob"})], "/tmp/gs_s5.json")
    print("step5", code)
    tok = json.load(open("/tmp/gs_s5.json"))
    if "access_token" not in tok:
        print("token exchange failed:", str(tok)[:200]); return 1

    # who is this token?
    code, loc, _ = curl(["-H", "Authorization: Bearer " + tok["access_token"],
                         HOST + "/api/v1/accounts/verify_credentials"], "/tmp/gs_s6.json")
    acct = json.load(open("/tmp/gs_s6.json"))
    rec = {"service": "gotosocial", "instance": HOST, "account": acct.get("acct"),
           "account_id": acct.get("id"), "client_id": app["client_id"],
           "client_secret": app["client_secret"], "access_token": tok["access_token"],
           "scopes": tok.get("scope") or scopes, "created_at": __import__("time").strftime("%Y-%m-%dT%H:%MZ", __import__("time").gmtime())}
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w") as fh:
        json.dump(rec, fh, indent=1)
    os.chmod(out_path, 0o600)
    print("OK", acct.get("acct"), "id", acct.get("id"), "scope", tok.get("scope"), "->", out_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
