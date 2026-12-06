#!/usr/bin/env python3
"""tg.py — Telegram rail for the office.

  python3 tg.py whoami            # bot identity
  python3 tg.py chat              # find the member's chat id from recent updates (he must /start first)
  python3 tg.py send "message"    # send to the stored chat id
  python3 tg.py updates           # raw recent updates

Token lives in ~/.telegram.env (mode 600). Chat id is cached in ~/.telegram.chat.
Telegram is preferred over SMS: free, unlimited length, no per-message cost.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

ENV = "/home/isomux/.telegram.env"
CHATF = "/home/isomux/.telegram.chat"


def token():
    for line in open(ENV):
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip()
    sys.exit("no token in " + ENV)


def api(method, **params):
    """One Bot API call. A 429 carries parameters.retry_after: wait it out and retry,
    up to 4 attempts, so a burst never silently drops a reply. Other HTTP errors raise."""
    url = f"https://api.telegram.org/bot{token()}/{method}"
    data = urllib.parse.urlencode(params).encode() if params else None
    for attempt in range(4):
        try:
            with urllib.request.urlopen(url, data, timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 429 or attempt == 3:
                raise
            wait = 5
            try:
                wait = int(json.loads(e.read().decode()).get("parameters", {}).get("retry_after", 5))
            except Exception:
                pass
            time.sleep(min(wait, 30) + 0.5)
        except urllib.error.URLError:
            if attempt == 3:
                raise
            time.sleep(1.5 * (attempt + 1))


def chat_id():
    if os.path.exists(CHATF):
        v = open(CHATF).read().strip()
        if v:
            return v
    return None



def split_text(text, limit=4096):
    """Split into chunks that Telegram accepts: the limit counts UTF-16 code units,
    so an emoji costs 2. Break on the last newline when one is reasonably late."""
    def units(ch):
        return 2 if ord(ch) > 0xFFFF else 1

    chunks, cur, size = [], [], 0
    for ch in text:
        u = units(ch)
        if size + u > limit:
            s = "".join(cur)
            cut = s.rfind("\n")
            if cut > limit // 2:
                chunks.append(s[:cut])
                rest = s[cut + 1:]
            else:
                chunks.append(s)
                rest = ""
            cur = list(rest)
            size = sum(units(c) for c in cur)
        cur.append(ch)
        size += u
    if cur:
        chunks.append("".join(cur))
    return [c for c in chunks if c.strip()]


def send_document(path, caption="", silent=False):
    """Upload a file to the member's chat with sendDocument (multipart, stdlib only)."""
    import mimetypes, uuid
    name = os.path.basename(path)
    boundary = "----tg" + uuid.uuid4().hex
    fields = {"chat_id": chat_id() or ""}
    if silent:
        fields["disable_notification"] = "true"
    if caption:
        fields["caption"] = caption[:1024]
    body = b""
    for k, v in fields.items():
        body += (f"--{boundary}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n").encode()
    ctype = mimetypes.guess_type(name)[0] or "application/octet-stream"
    with open(path, "rb") as fh:
        data = fh.read()
    body += (f"--{boundary}\r\nContent-Disposition: form-data; name=\"document\"; filename=\"{name}\"\r\n"
             f"Content-Type: {ctype}\r\n\r\n").encode() + data + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    req = urllib.request.Request(
        f"https://api.telegram.org/bot{token()}/sendDocument", data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        d = json.load(r)
    if not d.get("ok"):
        raise SystemExit("sendDocument failed: " + str(d)[:200])
    return d["result"].get("message_id")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "whoami"
    if cmd == "sendfile":
        if len(sys.argv) < 3:
            sys.exit("usage: tg.py sendfile <path> [caption]")
        path = sys.argv[2]
        cap = sys.argv[3] if len(sys.argv) > 3 else ""
        mid = send_document(path, cap)
        print("sent file", path, "message", mid)
        return
    if cmd == "whoami":
        d = api("getMe")
        print(d["result"]["username"], d["result"]["id"])
    elif cmd in ("chat", "updates"):
        d = api("getUpdates", timeout=0)
        found = []
        for u in d.get("result", []):
            m = u.get("message") or u.get("edited_message") or {}
            c = m.get("chat") or {}
            if c.get("id"):
                found.append((c["id"], c.get("first_name") or c.get("username"), (m.get("text") or "")[:40]))
        if cmd == "updates":
            print(json.dumps(found, indent=1))
        if found:
            cid = str(found[-1][0])
            with open(CHATF, "w") as f:
                f.write(cid)
            print("chat id stored:", cid, "from", found[-1][1])
        else:
            print("no updates — the member must send /start to the bot once")
    elif cmd == "send":
        cid = chat_id()
        if not cid:
            sys.exit("no chat id yet: run `tg.py chat` after the member sends /start")
        text = " ".join(sys.argv[2:])
        if not text or not text.strip():
            sys.exit("refusing to send an empty message (Telegram rejects it with 400)")
        chunks = split_text(text)
        ids, errs = [], []
        for i, chunk in enumerate(chunks):
            if i:
                time.sleep(0.4)  # keep order, stay far below the 30 msg/s cap
            try:
                d = api("sendMessage", chat_id=cid, text=chunk, disable_web_page_preview="true")
            except Exception as e:  # noqa: BLE001
                errs.append(str(e)[:160])
                break
            if d.get("ok"):
                ids.append(d["result"]["message_id"])
            else:
                errs.append(str(d)[:160])
                break
        if errs:
            sys.exit(f"send failed after {len(ids)}/{len(chunks)} chunks: {errs[0]}")
        # delivery ledger: the reply watchdog in inboxd.py reads this to notice a spooled
        # Telegram message that never got an answer on Telegram
        try:
            os.makedirs("/home/isomux/inbox/state", exist_ok=True)
            with open("/home/isomux/inbox/state/tg-sent.log", "a") as f:
                f.write(json.dumps({"ts": time.time(), "ids": ids, "chars": len(text)}) + "\n")
        except Exception:
            pass
        print(f"sent {len(ids)} message(s): " + " ".join(str(i) for i in ids))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
