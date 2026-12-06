#!/usr/bin/env python3
"""Create a fresh mail.tm mailbox and wait for a LinkedIn verification mail.
Writes /home/isomux/li-signup-mailbox.json: {address,password,token,id}
Usage: mailtm-new.py create | wait [timeout_s]
"""
import json, random, string, sys, time, urllib.request

API = "https://api.mail.tm"
OUT = "/home/isomux/li-signup-mailbox.json"

def req(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(API + path, data=data, method=method, headers={
        "Content-Type": "application/json",
        **({"Authorization": f"Bearer {token}"} if token else {}), "Accept": "application/json"})
    with urllib.request.urlopen(r, timeout=30) as resp:
        return json.load(resp)

def create():
    doms_raw = req("GET", "/domains")
    doms = doms_raw["hydra:member"] if isinstance(doms_raw, dict) else doms_raw
    dom = next((d["domain"] for d in doms if d.get("isActive")), None) or doms[0]["domain"]
    addr = "hexen" + "".join(random.choices(string.digits, k=6)) + "@" + dom
    pw = "".join(random.choices(string.ascii_letters + string.digits, k=16))
    acc = req("POST", "/accounts", {"address": addr, "password": pw})
    tok = req("POST", "/token", {"address": addr, "password": pw})["token"]
    json.dump({"address": addr, "password": pw, "token": tok, "id": acc["id"]},
              open(OUT, "w"))
    print("created", addr)

def wait(timeout_s=600):
    st = json.load(open(OUT))
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        mraw = req("GET", "/messages", token=st["token"])
        msgs = mraw["hydra:member"] if isinstance(mraw, dict) else mraw
        for m in msgs:
            if "linkedin" in (m.get("from", {}).get("address", "") + m.get("subject", "")).lower():
                full = req("GET", "/messages/" + m["id"], token=st["token"])
                body = full.get("text") or full.get("html", [""])[0] if isinstance(full.get("html"), list) else (full.get("text") or "")
                import re
                codes = re.findall(r"\b(\d{6})\b", body)
                links = re.findall(r"https://www\.linkedin\.com/[^\"' ]+", body)
                out = {"code": codes[0] if codes else None, "link": links[0] if links else None,
                       "subject": m.get("subject"), "from": m.get("from", {}).get("address")}
                json.dump({**st, "linkedin_mail": out}, open(OUT, "w"))
                print("LINKEDIN MAIL:", json.dumps(out)[:300])
                return
        print("no linkedin mail yet;", len(msgs), "msgs")
        time.sleep(10)
    print("TIMEOUT waiting for linkedin mail")

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "create"
    if cmd == "create": create()
    elif cmd == "wait": wait(int(sys.argv[2]) if len(sys.argv) > 2 else 600)
