#!/usr/bin/env python3
"""solve-hcaptcha.py — buy an hCaptcha/Turnstile solve from Anti-Captcha.

The office owns an Anti-Captcha account (rowanhexen). The key is NOT stored in
this repo. Lookup order:
  1. env ANTICAPTCHA_KEY
  2. /home/isomux/identities/anticaptcha.key  (chmod 600, one line)

Why a file/env and not the office secret proxy: Anti-Captcha takes the key in the
JSON body (clientKey), and the office proxy only substitutes headers, so a
header-form secret cannot carry it.

Usage:
  python3 bin/solve-hcaptcha.py hcaptcha <sitekey> <pageurl> [--proxy host:port:user:pass]
  python3 bin/solve-hcaptcha.py turnstile <sitekey> <pageurl>
Prints ONLY the token on stdout (so it can be captured); diagnostics go to stderr.
"""
import json
import os
import sys
import time
import urllib.request

API = "https://api.anti-captcha.com"
KEYFILE = "/home/isomux/identities/anticaptcha.key"


def key():
    # A file wins over the environment: a variable injected by the office may be a
    # placeholder (its value is substituted only for the host's header/query form).
    if os.path.exists(KEYFILE):
        k = open(KEYFILE).read().strip()
        if k:
            return k
    k = os.environ.get("ANTICAPTCHA_KEY", "").strip()
    if not k:
        sys.exit("no Anti-Captcha key: set ANTICAPTCHA_KEY or write " + KEYFILE)
    return k


def post(path, body):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode(),
                                 headers={"Content-Type": "application/json"})
    return json.load(urllib.request.urlopen(req, timeout=45))


def main():
    if len(sys.argv) < 4:
        sys.exit("usage: solve-hcaptcha.py <hcaptcha|turnstile> <sitekey> <url>")
    kind, sitekey, url = sys.argv[1], sys.argv[2], sys.argv[3]
    rqdata = ua = None
    invisible = "--invisible" in sys.argv
    for i, a in enumerate(sys.argv):
        if a == "--rqdata" and i + 1 < len(sys.argv):
            rqdata = sys.argv[i + 1]
        if a == "--ua" and i + 1 < len(sys.argv):
            ua = sys.argv[i + 1]
    # Preflight: prove the key authenticates and show the balance before spending.
    bal = post("/getBalance", {"clientKey": key()})
    if bal.get("errorId"):
        sys.exit("key rejected: %s %s" % (bal.get("errorCode"), bal.get("errorDescription")))
    print("balance %.4f" % float(bal.get("balance") or 0), file=sys.stderr)
    task = {"type": "HCaptchaTaskProxyless" if kind == "hcaptcha" else "TurnstileTaskProxyless",
            "websiteURL": url, "websiteKey": sitekey}
    px = None
    for i, a in enumerate(sys.argv):
        if a == "--proxy" and i + 1 < len(sys.argv):
            px = sys.argv[i + 1]
    if px:
        host, port, user, pw = px.split(":")
        task["type"] = "HCaptchaTask" if kind == "hcaptcha" else "TurnstileTask"
        task.update({"proxyType": "http", "proxyAddress": host,
                     "proxyPort": int(port), "proxyLogin": user, "proxyPassword": pw})
    if ua:
        task["userAgent"] = ua
    if invisible and kind == "hcaptcha":
        task["isInvisible"] = True
    if rqdata and kind == "hcaptcha":
        # Discord's hCaptcha is enterprise-shaped: the token must carry rqdata.
        task["enterprisePayload"] = {"rqdata": rqdata}
    r = post("/createTask", {"clientKey": key(), "task": task})
    if r.get("errorId"):
        sys.exit("createTask failed: %s %s" % (r.get("errorCode"), r.get("errorDescription")))
    tid = r["taskId"]
    print("task %s created" % tid, file=sys.stderr)
    deadline = time.time() + 300
    while time.time() < deadline:
        time.sleep(6)
        s = post("/getTaskResult", {"clientKey": key(), "taskId": tid})
        if s.get("errorId"):
            sys.exit("getTaskResult failed: %s %s" % (s.get("errorCode"), s.get("errorDescription")))
        if s.get("status") == "ready":
            print(s["solution"].get("gRecaptchaResponse") or s["solution"].get("token"))
            return
    sys.exit("timed out after 5 min")


if __name__ == "__main__":
    main()
