#!/usr/bin/env python3
"""inboxd — one daemon that keeps the Telegram bot and the mail box actually drained.

What it does, every cycle:
  * Telegram: long-polls getUpdates, keeps the offset on disk so nothing is replayed,
    accepts only the member's chat, and spools each new message.
  * Mail: polls mail.tm (token refreshed on 401, backs off on 429), dedupes by message id,
    and spools each new message.
  * Proton: every 10 min, runs storefront/proton_scan.js against the saved browser
    session and spools new inbox rows (the customer-facing mailbox).

Spool: /home/isomux/inbox/pending/<ts>-<src>-<id>.json   (one file per new item)
Done:  moved to /home/isomux/inbox/done/ after an agent handles it.
State: /home/isomux/inbox/{tg-offset,mail-seen.json,proton-seen.json,heartbeat.json}
Log:   /home/isomux/inbox/inboxd.log

Run:  nohup python3 /home/isomux/inboxd.py >> /home/isomux/inbox/inboxd.out 2>&1 &
"""
import json
import os
import re
import subprocess
import sys
import hashlib
import hmac
import threading
import time
from datetime import datetime, timedelta
import urllib.error
import urllib.parse
import urllib.request

# A tap on an inline card must be answered, so the client stops its spinner. This import
# used to sit inside the module docstring, so it never ran: every callback_query raised
# NameError, the update was never acknowledged, and the card froze on the member's phone.
if os.path.dirname(os.path.abspath(__file__)) not in sys.path:
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import tg_callbacks
except Exception:
    tg_callbacks = None

BASE = "/home/isomux/inbox"
MAIL_BACKOFF = 300
PROTON_INTERVAL = 600   # headless chrome is heavy on a 1.5G box; every 10 min
PROTON_OK = True
PENDING = os.path.join(BASE, "pending")
STATE = os.path.join(BASE, "state")
LOG = os.path.join(BASE, "inboxd.log")
TG_ENV = "/home/isomux/.telegram.env"
TG_CHAT = "/home/isomux/.telegram.chat"
MAIL_ACCOUNT = "/home/isomux/mail/.account"
MAILT = "https://api.mail.tm"

for d in (BASE, PENDING, STATE):
    os.makedirs(d, exist_ok=True)


def log(msg):
    line = f"{time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())} {msg}"
    print(line, flush=True)
    try:
        if os.path.exists(LOG) and os.path.getsize(LOG) > 1_000_000:
            os.replace(LOG, LOG + ".1")
        with open(LOG, "a") as f:
            f.write(line + "\n")
    except Exception:
        pass


def read(path, default=""):
    try:
        with open(path) as f:
            return f.read().strip()
    except Exception:
        return default


def write(path, text):
    tmp = path + ".tmp"
    with open(tmp, "w") as f:
        f.write(text)
    os.replace(tmp, path)


def spool(src, ident, payload):
    safe = "".join(c for c in str(ident) if c.isalnum() or c in "-_")[:40]
    path = os.path.join(PENDING, f"{int(time.time())}-{src}-{safe}.json")
    if os.path.exists(path):
        return False
    write(path, json.dumps({"src": src, "id": ident, "spooled_at": time.time(), **payload}, indent=1))
    log(f"SPOOLED {src} {ident}")
    if src == "tg":
        watch_add(os.path.basename(path), (payload or {}).get("text", ""))
    return True


# Proton renders dates as relative labels ("10:02 PM", "Yesterday", "Sunday") that change
# as time passes. Using them raw made every message re-spool at each midnight; map each
# label to an absolute date so one message keeps one dedupe key for its whole life.
WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
TIME_LABEL = re.compile(r"^\d{1,2}:\d{2}\s*(?:AM|PM)?$", re.I)


def stable_date(label, captured=None):
    """Absolute YYYY-MM-DD for a Proton date label. captured: epoch when the row was seen."""
    s = (label or "").strip()
    now = datetime.now()
    if TIME_LABEL.match(s):
        # only shown for today's mail; during migration use when the row was seen
        when = datetime.fromtimestamp(captured) if captured else now
        return when.strftime("%Y-%m-%d")
    low = s.lower()
    if low in ("today", "just now"):
        return now.strftime("%Y-%m-%d")
    if low == "yesterday":
        return (now - timedelta(days=1)).strftime("%Y-%m-%d")
    name = s.title()
    if name in WEEKDAYS:
        back = (now.weekday() - WEEKDAYS.index(name)) % 7 or 7
        return (now - timedelta(days=back)).strftime("%Y-%m-%d")
    for fmt in ("%b %d", "%d %b", "%b %d, %Y"):
        try:
            dt = datetime.strptime(s, fmt)
            if dt.year == 1900:
                dt = dt.replace(year=now.year)
            if dt > now:
                dt = dt.replace(year=dt.year - 1)
            return dt.strftime("%Y-%m-%d")
        except ValueError:
            pass
    return s



# ------------------------------------------------- webhook wake (Telegram)
# The drain schedule is a 20-minute safety net; this makes a real Telegram message
# reach the agent in seconds. Hook + secret live in /home/isomux/.tgwebhook.json (0600).
HOOK_FILE = "/home/isomux/.tgwebhook.json"


def notify_tg(from_name, text, files=None):
    try:
        hook = json.load(open(HOOK_FILE))
    except Exception:
        return
    text = text or ""
    if files:
        text = (text + "\n\n[attachment: " + ", ".join(files) + "]").strip()
    body = json.dumps({"from": from_name, "text": text[:1500],
                       "files": files or []}).encode()
    sig = hmac.new(hook["secret"].encode(), body, hashlib.sha256).hexdigest()
    req = urllib.request.Request(
        hook["url"], data=body,
        headers={"Content-Type": "application/json",
                 "X-Telegram-Signature": sig,
                 "X-Webhook-Event": "telegram.message"})
    try:
        urllib.request.urlopen(req, timeout=15).read()
        log(f"webhook wake sent for {from_name}")
    except Exception as e:
        log(f"webhook wake failed: {type(e).__name__} {str(e)[:60]}")

# ------------------------------------------------- telegram reply watchdog
# The failure this fixes: a message is spooled and the agent answers in office chat only,
# so the member waits forever on his phone. Every send through tg.py appends to
# tg-sent.log; if a spooled message has no send after it within the deadline, wake again,
# at most twice. Test hook: TG_REPLY_DEADLINE (seconds).
REPLY_LOG = os.path.join(STATE, "tg-sent.log")
REPLY_WATCH = os.path.join(STATE, "tg-reply-watch.json")
REPLY_DEADLINE = int(os.environ.get("TG_REPLY_DEADLINE", "600"))
REPLY_MAX_REWAKES = int(os.environ.get("TG_REPLY_MAX_REWAKES", "2"))


def _watch_load():
    try:
        w = json.loads(read(REPLY_WATCH) or "{}")
    except Exception:
        w = {}
    if not isinstance(w, dict) or "entries" not in w:
        w = {"entries": {}, "used": []}
    return w


def _watch_save(w):
    w["used"] = w.get("used", [])[-200:]
    write(REPLY_WATCH, json.dumps(w, indent=1)[:200000])


def watch_add(name, text):
    w = _watch_load()
    w["entries"][name] = {"spooled_at": time.time(), "text": (text or "")[:120], "rewakes": 0}
    _watch_save(w)


def _sends():
    """Every successful tg.py send, oldest first (ts values)."""
    out = []
    try:
        with open(REPLY_LOG) as f:
            for line in f:
                line = line.strip()
                if not line:
                    continue
                try:
                    out.append(float(json.loads(line)["ts"]))
                except Exception:
                    continue
    except Exception:
        return []
    return sorted(out)


def reply_watch():
    """One pass: each pending Telegram message needs its own send after it arrived.
    A send answers at most one message. Unanswered past the deadline -> re-wake,
    at most REPLY_MAX_REWAKES times. Returns the number of re-wakes sent."""
    w = _watch_load()
    entries = w.get("entries") or {}
    if not entries:
        return 0
    now = time.time()
    used = set(w.get("used") or [])
    free = [t for t in _sends() if t not in used]
    rewakes = 0
    changed = False
    for name in sorted(entries, key=lambda n: entries[n].get("spooled_at", 0)):
        ent = entries[name]
        spooled = ent.get("spooled_at", 0)
        cand = [t for t in free if t > spooled]
        if cand:
            used.add(cand[0]); free.remove(cand[0])
            del entries[name]; changed = True; continue
        if not os.path.exists(os.path.join(PENDING, name)):
            log(f"tg reply missing: {ent.get('text', '')[:60]}")
            del entries[name]; changed = True; continue
        if now - spooled > REPLY_DEADLINE and ent.get("rewakes", 0) < REPLY_MAX_REWAKES:
            ent["rewakes"] = ent.get("rewakes", 0) + 1
            changed = True
            notify_tg("reply-watch",
                      f"[no telegram reply after {int((now - spooled) // 60)} min] {ent.get('text', '')}\n\n"
                      'Answer this on Telegram with: python3 /home/isomux/tg.py send "<text>"')
            log(f"tg reply watchdog re-wake {ent['rewakes']}/{REPLY_MAX_REWAKES}")
            rewakes += 1
    if changed:
        w["entries"] = entries
        w["used"] = sorted(used)
        _watch_save(w)
    return rewakes


# ---------------------------------------------------------------- telegram

TG_TOKEN = ""
env = read(TG_ENV)
for line in env.splitlines():
    if line.startswith("TELEGRAM_BOT_TOKEN="):
        TG_TOKEN = line.split("=", 1)[1].strip()
MEMBER_CHAT = read(TG_CHAT)


def tg_call(method, **params):
    url = f"https://api.telegram.org/bot{TG_TOKEN}/{method}"
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(url, data=data)
    with urllib.request.urlopen(req, timeout=40) as r:
        return json.load(r)


def tg_download(file_id, name_hint=""):
    """Fetch a Telegram file into ./tg-inbox and return its path (0600)."""
    import time as _t
    d = "/home/isomux/tg-inbox"
    os.makedirs(d, exist_ok=True)
    try:
        j = tg_call("getFile", file_id=file_id)
        if not j.get("ok"):
            return None
        fp = j["result"]["file_path"]
        ext = os.path.splitext(fp)[1] or os.path.splitext(name_hint or "")[1] or ".bin"
        out = os.path.join(d, f"tg-{int(_t.time())}-{file_id[-8:]}{ext}")
        url = f"https://api.telegram.org/file/bot{TG_TOKEN}/{fp}"
        with urllib.request.urlopen(url, timeout=60) as r, open(out, "wb") as f:
            f.write(r.read())
        os.chmod(out, 0o600)
        return out
    except Exception as e:
        log(f"tg download failed: {type(e).__name__} {str(e)[:60]}")
        return None


def tg_cycle():
    """Long-poll once. Returns number of new messages spooled."""
    if not TG_TOKEN:
        return 0
    offset = int(read(os.path.join(STATE, "tg-offset"), "0") or 0)
    try:
        out = tg_call("getUpdates", offset=offset, timeout=25,
                      allowed_updates=json.dumps(["message", "callback_query"]))
    except Exception as e:
        # a 25 s long-poll timeout is the normal idle path; only real faults are worth a line
        if "timed out" not in str(e).lower():
            log(f"tg poll failed: {type(e).__name__} {str(e)[:80]}")
        return 0
    n = 0
    for upd in out.get("result", []):
        offset = max(offset, upd["update_id"] + 1)
        # Persist before handling. The offset used to be written once at the end of the
        # cycle, so one update that raised was replayed forever: a single inline-button tap
        # produced a tight NameError loop and the card froze. One bad update must cost one
        # update, never the poller.
        write(os.path.join(STATE, "tg-offset"), str(offset))
        try:
            n += _handle_update(upd)
        except Exception as e:
            log(f"tg update {upd.get('update_id')} failed: {type(e).__name__} {str(e)[:80]}")
    write(os.path.join(STATE, "tg-offset"), str(offset))
    return n


def _handle_update(upd):
    """Handle one update. Returns 1 when something was spooled."""
    if upd.get("callback_query"):
        if not tg_callbacks:
            log("callback_query but tg_callbacks failed to import — answering nothing")
        else:
            text = tg_callbacks.handle(TG_TOKEN, upd["callback_query"])
            if text:
                log("CALLBACK " + text[:80].replace("\n", " | "))
                return 1
        return 0
    msg = upd.get("message") or {}
    chat = str((msg.get("chat") or {}).get("id", ""))
    text = msg.get("text") or msg.get("caption") or ""
    files = []
    file_name = None
    if msg.get("document"):
        doc = msg["document"]
        file_name = doc.get("file_name")
        path = tg_download(doc["file_id"], file_name or "")
        if path:
            files.append(path)
    elif msg.get("photo"):
        path = tg_download(msg["photo"][-1]["file_id"], "")
        if path:
            files.append(path)
    elif msg.get("voice") or msg.get("audio") or msg.get("video"):
        k = "voice" if msg.get("voice") else ("audio" if msg.get("audio") else "video")
        path = tg_download(msg[k]["file_id"], "")
        if path:
            files.append(path)
    if not text and not files:
        return 0
    if MEMBER_CHAT and chat != MEMBER_CHAT:
        log(f"tg ignored chat {chat}")
        return 0
    who = (msg.get("from") or {}).get("first_name", "member")
    rec = {"chat_id": chat, "from": who, "text": text}
    if files:
        rec["files"] = files
        if file_name:
            rec["file_name"] = file_name
    if spool("tg", msg.get("message_id"), rec):
        threading.Thread(target=notify_tg, args=(who, text, files), daemon=True).start()
        return 1
    return 0


# -------------------------------------------------------------------- mail

def mail_cycle():
    """Poll mail.tm once. Returns number of new messages spooled."""
    try:
        acct = json.load(open(MAIL_ACCOUNT))
    except Exception:
        return 0

    def api(path, token=None, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(MAILT + path, data=data,
                                     headers={"Content-Type": "application/json",
                                              "Accept": "application/json"})
        if token:
            req.add_header("Authorization", "Bearer " + token)
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)

    token = read(os.path.join(STATE, "mail-token")) or acct.get("token", "")
    seen = json.loads(read(os.path.join(STATE, "mail-seen.json"), "[]") or "[]")
    try:
        msgs = api("/messages", token)
    except urllib.error.HTTPError as e:
        if e.code == 401:
            try:
                token = api("/token", body={"address": acct["address"], "password": acct["password"]})["token"]
                write(os.path.join(STATE, "mail-token"), token)
                msgs = api("/messages", token)
            except Exception as e2:
                log(f"mail auth failed: {e2}")
                return 0
        elif e.code == 429:
            log("mail 429, backing off")
            global MAIL_BACKOFF
            MAIL_BACKOFF = min(3600, max(300, MAIL_BACKOFF * 2))
            return 0
        else:
            log(f"mail http {e.code}")
            return 0
    except Exception as e:
        log(f"mail poll failed: {type(e).__name__}")
        return 0

    items = msgs if isinstance(msgs, list) else msgs.get("hydra:member", [])
    n = 0
    for m in items:
        mid = m.get("id")
        if not mid or mid in seen:
            continue
        try:
            full = api("/messages/" + mid, token)
        except Exception:
            full = m
        body = full.get("text") or ""
        if not body and full.get("html"):
            import re
            html = full["html"] if isinstance(full["html"], str) else " ".join(full["html"])
            body = re.sub(r"<[^>]+>", " ", html)
        if spool("mail", mid, {
            "from": (m.get("from") or {}).get("address", ""),
            "subject": m.get("subject", ""),
            "text": body[:8000],
        }):
            n += 1
        seen.append(mid)
    write(os.path.join(STATE, "mail-seen.json"), json.dumps(seen[-500:]))
    return n


def proton_cycle():
    """Scan the Proton inbox (<mailbox>@proton.me) via a headless browser.

    The customer-facing mailbox. node proton_scan.js prints one JSON line of inbox
    rows; dedupe on subject|sender|date. First run only seeds state so the 20 rows
    already sitting there are not replayed as "new".
    Returns None when the scan itself failed (auth lost, browser crash) so the
    heartbeat can say so.
    """
    global PROTON_OK
    script = "/home/isomux/storefront/proton_scan.js"
    try:
        out = subprocess.run(["node", script], capture_output=True, text=True, timeout=360)
    except Exception as e:
        log(f"proton scan error {type(e).__name__}")
        PROTON_OK = False
        return None
    line = ""
    for l in out.stdout.splitlines():
        if l.startswith("JSON "):
            line = l[5:]
    if not line:
        log("proton scan: no JSON (stderr tail " + out.stderr.strip()[-120:] + ")")
        PROTON_OK = False
        return None
    try:
        data = json.loads(line)
    except ValueError:
        PROTON_OK = False
        return None
    if data.get("locked"):
        log("proton scan: busy with another scan, skipping this cycle")
        return 0
    if not data.get("loggedIn"):
        log("proton scan: AUTH lost — session needs a fresh login")
        PROTON_OK = False
        return None
    PROTON_OK = True

    state_path = os.path.join(STATE, "proton-seen.json")
    seeded = os.path.exists(state_path)
    seen = {}
    if seeded:
        try:
            seen = json.loads(read(state_path, "{}") or "{}")
        except ValueError:
            seen = {}
        # migrate keys written with raw relative labels to absolute dates
        fixed = {}
        for k, v in seen.items():
            parts = k.rsplit("|", 2)
            if len(parts) == 3:
                fixed["|".join([parts[0], parts[1], stable_date(parts[2], v)])] = v
            else:
                fixed[k] = v
        seen = fixed

    n = 0
    for row in data.get("rows", []):
        key = "|".join([row.get("subject", ""), row.get("sender", ""), stable_date(row.get("date", ""))])
        if key in seen:
            continue
        seen[key] = int(time.time())
        if seeded and spool("proton", key.replace("|", "-")[:40], {
            "from": row.get("sender", ""),
            "subject": row.get("subject", ""),
            "date": row.get("date", ""),
        }):
            n += 1
    # keep state bounded — newest 400 keys
    if len(seen) > 400:
        keep = sorted(seen.items(), key=lambda kv: kv[1])[-400:]
        seen = dict(keep)
    write(state_path, json.dumps(seen))
    if not seeded:
        log(f"proton: seeded {len(seen)} existing rows")
    return n


def heartbeat(tg_ok, mail_ok, new, proton_ok=True):
    write(os.path.join(BASE, "heartbeat.json"), json.dumps({
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "epoch": int(time.time()), "tg_ok": tg_ok, "mail_ok": mail_ok,
        "proton_ok": proton_ok,
        "spooled_this_cycle": new,
        "pending": len(os.listdir(PENDING)),
    }, indent=1))


def main():
    log("inboxd start")
    last_mail = 0
    last_proton = 0
    mail_ok = True
    global PROTON_OK
    PROTON_OK = True
    while True:
        try:
            n_tg = tg_cycle()
        except Exception as e:
            log(f"tg cycle error {type(e).__name__}")
            n_tg = 0
        n_mail = 0
        if time.time() - last_mail > MAIL_BACKOFF:
            try:
                n_mail = mail_cycle()
                mail_ok = True
            except Exception as e:
                log(f"mail cycle error {type(e).__name__}")
                mail_ok = False
            last_mail = time.time()
        n_proton = 0
        if time.time() - last_proton > PROTON_INTERVAL:
            try:
                r = proton_cycle()
                n_proton = r or 0
            except Exception as e:
                log(f"proton cycle error {type(e).__name__}")
                PROTON_OK = False
            last_proton = time.time()
        try:
            reply_watch()
        except Exception as e:
            log(f"reply watch error {type(e).__name__}")
        heartbeat(True, mail_ok, n_tg + n_mail + n_proton, PROTON_OK)


if __name__ == "__main__":
    main()
