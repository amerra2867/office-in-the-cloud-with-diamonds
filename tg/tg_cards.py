#!/usr/bin/env python3
"""tg_cards.py — put a decision on Telegram as tappable choices.

    python3 /home/isomux/tg_cards.py "Question one line?" "Option A" "Option B" [--pick 1] [--note "why"]

Sends one message with an inline keyboard. The chosen option comes back through inboxd as a
message from the member ("DECISION — ... → Option"), so the agent's normal turn handles it.
The recommended option is marked with a star. Also prints the numbered text so the caller can log it.
"""
import json
import os
import secrets
import sys
import time
import urllib.parse
import urllib.request

ENV = "/home/isomux/.telegram.env"
CHATF = "/home/isomux/.telegram.chat"
ASKS = "/home/isomux/.tg-asks.json"


def token():
    for line in open(ENV):
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip()
    sys.exit("no token")


def chat():
    v = open(CHATF).read().strip()
    if not v:
        sys.exit("no chat id")
    return v


def api(method, **params):
    data = urllib.parse.urlencode(params).encode()
    with urllib.request.urlopen(f"https://api.telegram.org/bot{token()}/{method}", data, timeout=30) as r:
        return json.load(r)


def main():
    args = sys.argv[1:]
    pick = 1
    note = ""
    if "--pick" in args:
        i = args.index("--pick")
        pick = int(args[i + 1])
        del args[i:i + 2]
    if "--note" in args:
        i = args.index("--note")
        note = args[i + 1]
        del args[i:i + 2]
    if len(args) < 2:
        sys.exit('usage: tg_cards.py "question" "option" ["option" ...] [--pick N] [--note text]')
    question, options = args[0], args[1:]

    askid = secrets.token_hex(4)
    mapping = {}
    try:
        mapping = json.load(open(ASKS))
    except Exception:
        pass
    mapping[askid] = {"prompt": question, "options": options, "created": int(time.time())}
    with open(ASKS, "w") as f:
        json.dump(mapping, f)
    os.chmod(ASKS, 0o600)

    lines = [f"DECISION — {question}", ""]
    for i, opt in enumerate(options, 1):
        mark = "  ← my pick" if i == pick else ""
        lines.append(f"{i}. {opt}{mark}")
    if note:
        lines += ["", note]
    lines += ["", "Tap a choice, or reply with a number."]

    keyboard = {
        "inline_keyboard": [
            [{"text": ("★ " if i == pick else "") + opt[:60], "callback_data": f"a:{askid}:{i}"}]
            for i, opt in enumerate(options, 1)
        ]
    }
    d = api("sendMessage", chat_id=chat(), text="\n".join(lines),
            reply_markup=json.dumps(keyboard))
    if not d.get("ok"):
        sys.exit("sendMessage failed: " + str(d)[:200])
    print("ask", askid, "message", d["result"]["message_id"])
    print("\n".join(lines))


if __name__ == "__main__":
    main()
