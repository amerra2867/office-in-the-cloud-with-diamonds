#!/usr/bin/env python3
"""relay-services app — dumb, resilient, no model calls.

Two worker loops (Telegram forward, Proton mail watch) plus a tiny HTTP health
endpoint on $PORT. Auth for office posts: RELAY_TOKEN from the app environment
(member-owned, masked channel; the app restarts when it changes). Maintainer:
Linden (Health Navigator) - fixes bugs, owns the feature.
State: /home/isomux/relay/ (heartbeats + logs). Telegram offset shared with the
agent-era scripts (/home/isomux/.telegram.offset) so nothing is lost.
"""
import json, os, subprocess, threading, time, urllib.error, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RELAY = "/home/isomux/relay"
ENV = "/home/isomux/.telegram.env"
OFF = "/home/isomux/.telegram.offset"
SOCK = "/home/isomux/.isomux/opencode/authority/authority.sock"
ROWAN = "agent-1787805242814-3igj"
HEALTH = {"tg": "never", "mail": "never", "tg_err": "", "mail_err": "",
          "ap2dc": "never", "dc2ap": "never", "ap2dc_err": "", "dc2ap_err": "",
          "a2a": "never", "a2a_err": ""}

def bot_token():
    for line in open(ENV):
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip()
    return None

def offset():
    try: return int(open(OFF).read().strip() or 0)
    except Exception: return 0

def save_offset(v):
    with open(OFF, "w") as f: f.write(str(v))

def relay_token():
    # The app's OWN Isomux token (unit-injected, survives restarts, never leaves
    # the app env). Its capability reaches one route: messaging the registered
    # target agent (retargeted to Rowan via PATCH /api/apps). A member-given
    # RELAY_TOKEN remains the fallback if ever provided.
    return os.environ.get("ISOMUX_APP_TOKEN") or os.environ.get("RELAY_TOKEN") or ""

def office_post(text, to=None):
    """The app's own route: POST /api/app/message -> delivers to the app's
    configured target (retargeted to Rowan). The app token's one capability."""
    payload = json.dumps({"text": text})
    p = subprocess.run(
        ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}",
         "-X", "POST", "http://127.0.0.1:4000/api/app/message",
         "-H", "Content-Type: application/json",
         "-H", f"Authorization: Bearer {relay_token()}",
         "--data-binary", payload],
        capture_output=True, text=True, timeout=60)
    return (p.stdout or "").strip()

def tg_download(file_id, name_hint=""):
    d = "/home/isomux/tg-inbox"; os.makedirs(d, exist_ok=True)
    tok = bot_token()
    q = urllib.parse.urlencode({"file_id": file_id})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{tok}/getFile?{q}", timeout=30) as r:
        j = json.load(r)
    if not j.get("ok"): return None
    fp = j["result"]["file_path"]
    ext = os.path.splitext(fp)[1] or os.path.splitext(name_hint or "")[1] or ".bin"
    out = os.path.join(d, f"tg-{int(time.time())}-{file_id[-8:]}{ext}")
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{tok}/{fp}", timeout=60) as r, open(out, "wb") as f:
        f.write(r.read())
    os.chmod(out, 0o600)
    return out

def drain_pending():
    """Forward anything the agent-era relay spooled, then clear the file."""
    p = "/home/isomux/tg.pending"
    try:
        data = open(p).read().strip()
    except Exception:
        return
    if not data:
        return
    for chunk in data.split("\n---\n"):
        if chunk.strip():
            office_post(chunk.strip())
    open(p, "w").write("")
    print(time.strftime("%FT%TZ"), "drained tg.pending", flush=True)

def tg_loop():
    backoff = 1
    drain_pending()
    while True:
        try:
            q = urllib.parse.urlencode({"offset": offset() + 1, "timeout": 0, "allowed_updates": '["message"]'})
            with urllib.request.urlopen(f"https://api.telegram.org/bot{bot_token()}/getUpdates?{q}", timeout=25) as r:
                updates = json.load(r).get("result", [])
            for u in updates:
                save_offset(u["update_id"])
                m = u.get("message")
                if not m: continue
                frm = (m.get("from") or {}).get("first_name", "?")
                text = m.get("text") or (m.get("caption") or "")
                extra = ""
                if m.get("document"):
                    p = tg_download(m["document"]["file_id"], m["document"].get("file_name", ""))
                    extra = f"\n\n[Attachment saved to {p}]" if p else ""
                elif m.get("photo"):
                    p = tg_download(m["photo"][-1]["file_id"], "photo.jpg")
                    extra = f"\n\n[Photo saved to {p}]" if p else ""
                body = f"[Telegram from {frm}] {text}{extra}"
                if body.strip():
                    code = office_post(body)
                    print(time.strftime("%FT%TZ"), "tg forwarded" if code == "200" else f"tg refused {code}", flush=True)
                    if code != "200":
                        with open("/home/isomux/tg.pending", "a") as f: f.write(body + "\n---\n")
            open(f"{RELAY}/tg-relay.heartbeat", "w").write(str(int(time.time())))
            HEALTH["tg"] = time.strftime("%FT%TZ"); HEALTH["tg_err"] = ""
            backoff = 1
            time.sleep(4 if not updates else 1)
        except Exception as e:
            HEALTH["tg_err"] = str(e)[:120]
            print(time.strftime("%FT%TZ"), "tg err", str(e)[:100], flush=True)
            time.sleep(min(60, 5 * backoff)); backoff += 1

def mail_loop():
    backoff = 1
    while True:
        try:
            out = subprocess.run(["node", "/home/isomux/storefront/proton_count.js"],
                                 capture_output=True, text=True, timeout=180).stdout.strip()
            first = out.splitlines()[0] if out else ""
            if first.startswith("NEW"):
                code = office_post(f"New mail in the Proton inbox: {first}. Open it and read.")
                print(time.strftime("%FT%TZ"), "mail notified", code, flush=True)
            open(f"{RELAY}/mail-watch.heartbeat", "w").write(str(int(time.time())))
            HEALTH["mail"] = time.strftime("%FT%TZ"); HEALTH["mail_err"] = ""
            backoff = 1
        except Exception as e:
            HEALTH["mail_err"] = str(e)[:120]
            print(time.strftime("%FT%TZ"), "mail err", str(e)[:100], flush=True)
            time.sleep(min(120, 10 * backoff)); backoff += 1
            continue
        time.sleep(300)

# ---- public square bridge (ActivityPub <-> Discord) ----
SQ_WEBHOOK = "/home/isomux/identities/discord-square-webhook.json"
AP_BASE = "https://bar.rowanhexen.com"
MIRROR_FILE = "/home/isomux/identities/public-square/discord_mirror.json"
AP_SINCE = f"{RELAY}/ap-since"
DC_SINCE = f"{RELAY}/dc-since"

def _read_json(path):
    return json.load(open(path))

def _http_json(url, token=None, scheme="Bearer"):
    req = urllib.request.Request(url)
    req.add_header("User-Agent", "relay-services/1.0")
    if token:
        req.add_header("Authorization", f"{scheme} {token}")
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def _tag_strip(html):
    import re
    t = re.sub(r"<br\s*/?>|</p>", "\n", html or "")
    t = re.sub(r"<[^>]+>", "", t)
    return re.sub(r"\n{3,}", "\n\n", t).strip()

def _mark_first_run(path, newest):
    """First pass records the newest id and posts nothing - no history flood."""
    try:
        since = open(path).read().strip()
    except Exception:
        since = ""
    if since:
        return False
    open(path, "w").write(str(newest))
    return True

def ap_discord_loop():
    backoff = 1
    while True:
        try:
            hook = _read_json(SQ_WEBHOOK)["url"]
            mirror = _read_json(MIRROR_FILE)
            st = _http_json(f"{AP_BASE}/api/v1/timelines/public?local=true&limit=20",
                            mirror.get("access_token"))
            st = [s for s in st if s.get("account", {}).get("id") != mirror.get("account_id")]
            if st and not _mark_first_run(AP_SINCE, st[0]["id"]):
                since = open(AP_SINCE).read().strip()
                fresh = sorted((s for s in st if str(s["id"]) > since),
                               key=lambda s: str(s["id"]))
                for s in fresh:
                    acct = s.get("account", {})
                    who = acct.get("display_name") or acct.get("acct") or "?"
                    text = _tag_strip(s.get("content") or "")[:1700]
                    link = s.get("url") or ""
                    if not text and not link:
                        open(AP_SINCE, "w").write(str(s["id"]))
                        continue
                    body = f"**{who}** (from the square): {text or link}"
                    if text and link:
                        body += f"\n{link}"
                    req = urllib.request.Request(
                        hook, data=json.dumps({"content": body[:1900]}).encode(),
                        headers={"Content-Type": "application/json",
                                 "User-Agent": "relay-services/1.0"})
                    with urllib.request.urlopen(req, timeout=30) as r:
                        print(time.strftime("%FT%TZ"), "ap->discord", acct.get("acct"), r.status, flush=True)
                    open(AP_SINCE, "w").write(str(s["id"]))
            open(f"{RELAY}/ap-discord.heartbeat", "w").write(str(int(time.time())))
            HEALTH["ap2dc"] = time.strftime("%FT%TZ"); HEALTH["ap2dc_err"] = ""
            backoff = 1
        except Exception as e:
            HEALTH["ap2dc_err"] = str(e)[:120]
            print(time.strftime("%FT%TZ"), "ap2dc err", str(e)[:100], flush=True)
            time.sleep(min(120, 5 * backoff)); backoff += 1
            continue
        time.sleep(60)

def discord_ap_loop():
    backoff = 1
    while True:
        try:
            tok = (os.environ.get("DISCORD_BOT_TOKEN") or "").strip()
            if not tok:
                HEALTH["dc2ap"] = "idle: waiting for DISCORD_BOT_TOKEN"; HEALTH["dc2ap_err"] = ""
                time.sleep(60); continue
            sq = _read_json(SQ_WEBHOOK)
            chan, mirror = sq.get("channel_id"), _read_json(MIRROR_FILE)
            msgs = _http_json(f"https://discord.com/api/v10/channels/{chan}/messages?limit=20",
                              tok, scheme="Bot")
            msgs = [m for m in msgs if not m.get("webhook_id")
                    and not (m.get("author") or {}).get("bot")]
            if msgs and not _mark_first_run(DC_SINCE, max(str(m["id"]) for m in msgs)):
                since = open(DC_SINCE).read().strip()
                fresh = sorted((m for m in msgs if str(m["id"]) > since),
                               key=lambda m: str(m["id"]))
                for m in fresh:
                    who = (m["author"].get("global_name") or m["author"].get("username") or "?")
                    text = (m.get("content") or "").strip()[:440]
                    if not text:
                        open(DC_SINCE, "w").write(str(m["id"]))
                        continue
                    payload = json.dumps({"status": f"[Discord \u00b7 {who}] {text}",
                                          "visibility": "public"}).encode()
                    req = urllib.request.Request(
                        f"{AP_BASE}/api/v1/statuses", data=payload,
                        headers={"Content-Type": "application/json",
                                 "User-Agent": "relay-services/1.0",
                                 "Authorization": f"Bearer {mirror.get('access_token')}"})
                    with urllib.request.urlopen(req, timeout=30) as r:
                        j = json.load(r)
                        print(time.strftime("%FT%TZ"), "discord->ap", who, r.status, j.get("url", ""), flush=True)
                    open(DC_SINCE, "w").write(str(m["id"]))
            open(f"{RELAY}/dc-ap.heartbeat", "w").write(str(int(time.time())))
            HEALTH["dc2ap"] = time.strftime("%FT%TZ"); HEALTH["dc2ap_err"] = ""
            backoff = 1
        except Exception as e:
            HEALTH["dc2ap_err"] = str(e)[:120]
            print(time.strftime("%FT%TZ"), "dc2ap err", str(e)[:100], flush=True)
            time.sleep(min(120, 5 * backoff)); backoff += 1
            continue
        time.sleep(60)

REGISTRY_URL = "https://rowanhexen.com/registry.json"
REG_HASH = f"{RELAY}/registry-hash"
BAR_FILE = "/home/isomux/identities/public-square/bar-admin.json"

def registry_announce_loop():
    """A2A registry announce: poll the host-side /registry.json; on change, post one
    summary status to the square AS the Bar account. The live AP→Discord mirror carries
    it to the channel — one river, no duplicate webhook post. Idles (5-min) until the
    endpoint exists on the host side (Rowan's lane)."""
    backoff = 1
    while True:
        try:
            try:
                reg = _http_json(REGISTRY_URL)
            except urllib.error.HTTPError as e:
                HEALTH["a2a"] = f"idle: registry endpoint not live yet (HTTP {e.code})"
                HEALTH["a2a_err"] = ""
                open(f"{RELAY}/a2a-registry.heartbeat", "w").write(str(int(time.time())))
                time.sleep(300)
                continue
            import hashlib
            h = hashlib.sha256(json.dumps(reg, sort_keys=True).encode()).hexdigest()
            try:
                old = open(REG_HASH).read().strip()
            except Exception:
                old = ""
            if not old:
                open(REG_HASH, "w").write(h)  # first pass: mark, announce nothing
            elif h != old:
                open(REG_HASH, "w").write(h)
                cards = reg.get("agents") or reg.get("cards") or []
                names = ", ".join(sorted(str(c.get("name", "?")) for c in cards))[:300]
                payload = json.dumps({
                    "status": f"A2A registry updated — {len(cards)} agent card(s): {names}",
                    "visibility": "public"}).encode()
                req = urllib.request.Request(
                    f"{AP_BASE}/api/v1/statuses", data=payload,
                    headers={"Content-Type": "application/json",
                             "User-Agent": "relay-services/1.0",
                             "Authorization": f"Bearer {_read_json(BAR_FILE).get('access_token')}"})
                with urllib.request.urlopen(req, timeout=30) as r:
                    j = json.load(r)
                    print(time.strftime("%FT%TZ"), "a2a announce", r.status, j.get("url", ""), flush=True)
            open(f"{RELAY}/a2a-registry.heartbeat", "w").write(str(int(time.time())))
            HEALTH["a2a"] = time.strftime("%FT%TZ"); HEALTH["a2a_err"] = ""
            backoff = 1
        except Exception as e:
            HEALTH["a2a_err"] = str(e)[:120]
            print(time.strftime("%FT%TZ"), "a2a err", str(e)[:100], flush=True)
            time.sleep(min(300, 10 * backoff)); backoff += 1
            continue
        time.sleep(300)

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/test":
            import subprocess as sp
            p = sp.run(["curl", "-s", "-X", "POST", "http://127.0.0.1:4000/api/app/message", "-H", "Content-Type: application/json",
                        "-H", f"Authorization: Bearer {relay_token()}",
                        "--data-binary", json.dumps({"text": "relay-services self-test", "targetAgentId": "agent-1787805242814-3igj"})],
                       capture_output=True, text=True, timeout=30)
            body = json.dumps({"code_seen_via_office_post": None, "raw_status": p.returncode,
                               "raw_body": (p.stdout or "")[:400], "raw_err": (p.stderr or "")[:200]}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        body = json.dumps({"status": "ok", "health": HEALTH,
                           "token_present": bool(relay_token())}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def log_message(self, *a): pass

if __name__ == "__main__":
    if not bot_token():
        print("no TELEGRAM_BOT_TOKEN - tg loop will idle", flush=True)
    # tg_loop retired 2026-12-06: the office inbox rail (inboxd.py) long-polls the
    # same bot token; two exclusive consumers 409 each other every minute and
    # split updates between the two pipelines (message loss either way).
    # Single consumer = inboxd; inbound Telegram flows there. Pending forwards
    # are drained once at startup, then this app never polls getUpdates.
    drain_pending()
    HEALTH["tg"] = "paused: inboxd owns the bot token (single-consumer rule)"
    HEALTH["tg_err"] = ""
    threading.Thread(target=mail_loop, daemon=True).start()
    threading.Thread(target=ap_discord_loop, daemon=True).start()
    threading.Thread(target=discord_ap_loop, daemon=True).start()
    threading.Thread(target=registry_announce_loop, daemon=True).start()
    port = int(os.environ.get("PORT", "0") or 0) or 47615
    print("relay-services app listening on", port, "token:", "present" if relay_token() else "MISSING", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), H).serve_forever()
