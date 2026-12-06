#!/usr/bin/env python3
"""tgwatch.py — drain new Telegram messages for the office bot.

Prints one line per new message; prints nothing when there is nothing new.
State (update offset) lives in ~/.telegram.offset so a run never re-sends.

Called by a scheduled run; needs no office credentials, only the bot token.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

ENV = "/home/isomux/.telegram.env"
OFF = "/home/isomux/.telegram.offset"


def token():
    for line in open(ENV):
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip()
    sys.exit("no token")


def _download(token_value, file_id, name_hint):
    """Fetch a Telegram file to ./tg-inbox and return its path."""
    import os, urllib.request, json, time
    d = "/home/isomux/tg-inbox"
    os.makedirs(d, exist_ok=True)
    q = urllib.parse.urlencode({"file_id": file_id})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{token_value}/getFile?{q}", timeout=30) as r:
        j = json.load(r)
    if not j.get("ok"):
        return None
    fp = j["result"]["file_path"]
    ext = os.path.splitext(fp)[1] or os.path.splitext(name_hint or "")[1] or ".bin"
    out = os.path.join(d, f"tg-{int(time.time())}-{file_id[-8:]}{ext}")
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{token_value}/{fp}", timeout=60) as r, open(out, "wb") as f:
        f.write(r.read())
    os.chmod(out, 0o600)
    return out


def main():
    off = 0
    if os.path.exists(OFF):
        try:
            off = int(open(OFF).read().strip() or 0)
        except ValueError:
            off = 0
    q = urllib.parse.urlencode({"offset": off + 1 if off else 0, "timeout": 0,
                               "allowed_updates": '["message"]'})
    try:
        with urllib.request.urlopen(f"https://api.telegram.org/bot{token()}/getUpdates?{q}",
                                    timeout=25) as r:
            d = json.load(r)
    except Exception as e:
        print(f"ERROR telegram unreachable: {e}")
        return
    if not d.get("ok"):
        print(f"ERROR {d.get('description')}")
        return
    updates = d.get("result", [])
    if not updates:
        return
    out = []
    last = off
    for u in updates:
        last = max(last, u.get("update_id", 0))
        if u.get("callback_query"):
            try:
                import tg_callbacks
                t = tg_callbacks.handle(token(), u["callback_query"])
                if t:
                    print("CALLBACK " + t.replace("\n", " | ")[:300])
            except Exception as e:
                print(f"CALLBACK error {type(e).__name__}")
            continue
        m = u.get("message") or {}
        text = (m.get("text") or "").strip()
        who = (m.get("from") or {}).get("first_name") or "unknown"
        if text:
            out.append(f"{who}: {text}"[:1500])
        else:
            fid = None; hint = ""
            if m.get("photo"):
                fid = m["photo"][-1]["file_id"]
            elif m.get("document"):
                fid = m["document"]["file_id"]; hint = m["document"].get("file_name") or ""
            elif m.get("voice") or m.get("audio") or m.get("video"):
                k = "voice" if m.get("voice") else ("audio" if m.get("audio") else "video")
                fid = m[k]["file_id"]
            if fid:
                path = _download(token(), fid, hint)
                cap = (m.get("caption") or "").strip()
                kind = "PHOTO" if m.get("photo") else ("FILE" if m.get("document") else "MEDIA")
                out.append(f"{kind} from {who}: {path or 'download failed'}{(' caption: ' + cap) if cap else ''}")
    with open(OFF, "w") as f:
        f.write(str(last))
    for line in out:
        print(line)


if __name__ == "__main__":
    main()
