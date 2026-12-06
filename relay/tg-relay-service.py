#!/usr/bin/env python3
"""Dumb Telegram relay service (no agent, no model calls).

Long-polls the office's Telegram bot and forwards each new message to Rowan,
authenticated with a member API token (RELAY_TOKEN) instead of an agent turn
handle - so it never expires and never wakes an agent. Shares the offset file
with tglisten.py/tgwatch.py so nothing is lost in overlaps. Kept deliberately
simple: the assigned maintainer (Linden) fixes it when it breaks.

Config: /home/isomux/relay/relay.env -> RELAY_TOKEN=<pat-...>  (0600)
Heartbeat: /home/isomux/relay/tg-relay.heartbeat (mtime = last loop)
Log: /home/isomux/relay/tg-relay.log
"""
import json, os, subprocess, sys, time, urllib.parse, urllib.request

ENV = "/home/isomux/.telegram.env"       # TELEGRAM_BOT_TOKEN=...
OFF = "/home/isomux/.telegram.offset"    # shared offset with the agent-era scripts
SOCK = "/home/isomux/.isomux/opencode/authority/authority.sock"
ROWAN = "agent-1787805242814-3igj"
RELAY_ENV = "/home/isomux/relay/relay.env"
HEART = "/home/isomux/relay/tg-relay.heartbeat"

def cfg(key, path):
    for line in open(path):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip()
    return None

def offset():
    try: return int(open(OFF).read().strip() or 0)
    except Exception: return 0

def save_offset(v):
    with open(OFF, "w") as f: f.write(str(v))

def poll(wait=0):
    q = urllib.parse.urlencode({"offset": offset() + 1, "timeout": wait, "allowed_updates": '["message"]'})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{cfg('TELEGRAM_BOT_TOKEN', ENV)}/getUpdates?{q}", timeout=wait + 20) as r:
        return json.load(r)

def download(file_id, name_hint=""):
    d = "/home/isomux/tg-inbox"; os.makedirs(d, exist_ok=True)
    q = urllib.parse.urlencode({"file_id": file_id})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{cfg('TELEGRAM_BOT_TOKEN', ENV)}/getFile?{q}", timeout=30) as r:
        j = json.load(r)
    if not j.get("ok"): return None
    fp = j["result"]["file_path"]
    ext = os.path.splitext(fp)[1] or os.path.splitext(name_hint or "")[1] or ".bin"
    out = os.path.join(d, f"tg-{int(time.time())}-{file_id[-8:]}{ext}")
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{cfg('TELEGRAM_BOT_TOKEN', ENV)}/{fp}", timeout=60) as r, open(out, "wb") as f:
        f.write(r.read())
    os.chmod(out, 0o600)
    return out

def forward(text, to=ROWAN):
    """POST to the office with the member API token (Bearer). Resilient: no turn expiry."""
    p = subprocess.run(
        ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}",
         "-X", "POST", f"http://isomux/api/agents/{to}/messages",
         "--unix-socket", SOCK,
         "-H", "Content-Type: text/plain",
         "-H", f"Authorization: Bearer {cfg('RELAY_TOKEN', RELAY_ENV)}",
         "--data-binary", text],
        capture_output=True, text=True, timeout=60)
    code = (p.stdout or "").strip()
    return code == "200", code

def describe(m):
    msg = m.get("message") or {}
    frm = (msg.get("from") or {}).get("first_name", "?")
    text = msg.get("text") or (msg.get("caption") or "")
    doc = msg.get("document")
    photo = msg.get("photo")
    extra = ""
    if doc:
        path = download(doc["file_id"], doc.get("file_name", ""))
        if path: extra = f"\n\n[Attachment saved to {path}: {doc.get('file_name','')}]"
    elif photo:
        path = download(photo[-1]["file_id"], "photo.jpg")
        if path: extra = f"\n\n[Photo saved to {path}]"
    return f"[Telegram from {frm}] {text}{extra}"

def main():
    idle = 0
    while True:
        try:
            updates = poll(0).get("result", [])
            for u in updates:
                if "message" not in u:
                    save_offset(u["update_id"]); continue
                save_offset(u["update_id"])
                text = describe(u)
                if not text.strip():
                    continue
                ok, code = forward(text)
                print(time.strftime("%FT%TZ"), "forwarded" if ok else f"refused {code}", flush=True)
                if not ok:
                    with open("/home/isomux/tg.pending", "a") as f:
                        f.write(text + "\n---\n")
            open(HEART, "w").write(str(int(time.time())))
            idle = 0
        except Exception as e:
            idle += 1
            print(time.strftime("%FT%TZ"), "err", str(e)[:120], flush=True)
            time.sleep(min(60, 5 * idle))
            continue
        time.sleep(4 if not updates else 1)

if __name__ == "__main__":
    main()
