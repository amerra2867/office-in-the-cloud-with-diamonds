#!/usr/bin/env python3
"""tg_callbacks.py — turn an inline-button tap into a member answer the agent can act on.

Telegram delivers a callback_query with the button's callback_data. This resolves
`a:<askid>:<index>` against /home/isomux/.tg-asks.json, acknowledges the tap, edits the
message to show the chosen option, spools a normal tg message for the inbox, and wakes the
agent through the same webhook as a typed message.

Used by inboxd (the live poller) and tgwatch (the occasional drainer), so either poller
handles a tap without the other losing it.
"""
import hashlib
import hmac
import json
import os
import time
import urllib.parse
import urllib.request

ASKS = "/home/isomux/.tg-asks.json"
PENDING = "/home/isomux/inbox/pending"
HOOK = "/home/isomux/.tgwebhook.json"


def _api(token, method, **params):
    data = urllib.parse.urlencode(params).encode()
    req = urllib.request.Request(f"https://api.telegram.org/bot{token}/{method}", data)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)


def _wake(text):
    try:
        hook = json.load(open(HOOK))
    except Exception:
        return
    body = json.dumps({"from": "the member", "text": text[:1500]}).encode()
    sig = hmac.new(hook["secret"].encode(), body, hashlib.sha256).hexdigest()
    req = urllib.request.Request(
        hook["url"], data=body,
        headers={"Content-Type": "application/json",
                 "X-Telegram-Signature": sig,
                 "X-Webhook-Event": "telegram.message"})
    try:
        urllib.request.urlopen(req, timeout=15).read()
    except Exception:
        pass


def _answer(token, cq, text):
    """Always acknowledge a tap. Unanswered callbacks spin forever on the member's phone."""
    try:
        _api(token, "answerCallbackQuery", callback_query_id=cq.get("id"), text=text[:190])
        return True
    except Exception:
        return False


def handle(token, cq):
    """Handle one callback_query. Returns the spooled text, or None if it is not ours."""
    data = cq.get("data") or ""
    if not data.startswith("a:"):
        _answer(token, cq, "Not a decision.")
        return None
    parts = data.split(":")
    if len(parts) != 3:
        _answer(token, cq, "That card is malformed — reply with a number.")
        return None
    _, askid, idx = parts
    try:
        mapping = json.load(open(ASKS))
        rec = mapping.get(askid)
    except Exception:
        rec = None
    if not rec:
        # Card expired (already answered, or the asks file was rebuilt). Acknowledge anyway,
        # otherwise the button keeps loading and the card looks frozen.
        _answer(token, cq, "That card expired — reply with a number.")
        return None
    try:
        opt = rec["options"][int(idx) - 1]
    except (ValueError, IndexError, KeyError):
        _answer(token, cq, "Unknown choice — reply with a number.")
        return None
    prompt = rec.get("prompt", "")
    chat = str(((cq.get("message") or {}).get("chat") or {}).get("id", ""))

    _answer(token, cq, f"Recorded: {opt}")
    mid = (cq.get("message") or {}).get("message_id")
    if mid and chat:
        try:
            _api(token, "editMessageText", chat_id=chat, message_id=mid,
                 text=f"DECISION — {prompt}\n\n→ {opt}")
        except Exception:
            pass

    text = f"DECISION ANSWER — {prompt}\n→ {opt}"
    ident = "cb-" + str(cq.get("id"))
    safe = "".join(c for c in ident if c.isalnum() or c in "-_")[:40]
    path = os.path.join(PENDING, f"{int(time.time())}-tg-{safe}.json")
    try:
        os.makedirs(PENDING, exist_ok=True)
        if not os.path.exists(path):
            with open(path, "w") as f:
                json.dump({"src": "tg", "id": ident, "spooled_at": time.time(),
                           "chat_id": chat, "from": "the member", "text": text,
                           "ask_id": askid}, f, indent=1)
    except Exception:
        pass
    _wake(text)

    try:
        del mapping[askid]
        with open(ASKS, "w") as f:
            json.dump(mapping, f)
    except Exception:
        pass
    return text
