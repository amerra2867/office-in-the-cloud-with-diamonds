#!/usr/bin/env python3
"""test-reply-watch.py — offline test for inboxd.reply_watch (no network, no real spool)."""
import json
import os
import sys
import tempfile
import time

sys.path.insert(0, "/home/isomux")
import inboxd  # noqa: E402

tmp = tempfile.mkdtemp(prefix="rw-")
inboxd.PENDING = os.path.join(tmp, "pending")
inboxd.STATE = os.path.join(tmp, "state")
os.makedirs(inboxd.PENDING)
os.makedirs(inboxd.STATE)
inboxd.REPLY_LOG = os.path.join(inboxd.STATE, "tg-sent.log")
inboxd.REPLY_WATCH = os.path.join(inboxd.STATE, "tg-reply-watch.json")

wakes = []
inboxd.notify_tg = lambda who, text, files=None: wakes.append((who, text))
logs = []
inboxd.log = lambda m: logs.append(m)

fail = 0


def check(name, cond, extra=""):
    global fail
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  {extra}"))
    if not cond:
        fail += 1


def spool_file(name):
    open(os.path.join(inboxd.PENDING, name), "w").write("{}")


def send(ts):
    with open(inboxd.REPLY_LOG, "a") as f:
        f.write(json.dumps({"ts": ts, "ids": [1], "chars": 9}) + "\n")


# 1. answered: a send after the spool clears it, no wake
spool_file("m1.json")
inboxd.watch_add("m1.json", "hello one")
send(time.time())
check("answered -> no wake", inboxd.reply_watch() == 0 and not wakes, wakes)
check("answered -> entry removed", inboxd._watch_load()["entries"] == {})

# 2. unanswered past deadline -> wake, capped
spool_file("m2.json")
inboxd.watch_add("m2.json", "hello two")
w = inboxd._watch_load()
w["entries"]["m2.json"]["spooled_at"] = time.time() - inboxd.REPLY_DEADLINE - 5
inboxd._watch_save(w)
n = inboxd.reply_watch()
check("unanswered -> one wake", n == 1 and len(wakes) == 1, (n, len(wakes)))
check("wake names the reply path", "tg.py send" in wakes[0][1], wakes[0][1][:80])
inboxd.reply_watch()
inboxd.reply_watch()
check("capped at 2 wakes", len(wakes) == inboxd.REPLY_MAX_REWAKES, len(wakes))

# 3. one send answers one message, not every message
wakes.clear()
os.remove(os.path.join(inboxd.PENDING, "m2.json"))
inboxd._watch_save({"entries": {}, "used": []})
spool_file("m3a.json"); inboxd.watch_add("m3a.json", "first of two")
time.sleep(0.02)
spool_file("m3b.json"); inboxd.watch_add("m3b.json", "second of two")
send(time.time())
reply_watch = inboxd.reply_watch()
ents = inboxd._watch_load()["entries"]
check("one send clears exactly one entry", "m3a.json" not in ents and "m3b.json" in ents, list(ents))
send(time.time() + 0.01)
inboxd.reply_watch()
check("second send clears the second", inboxd._watch_load()["entries"] == {})

# 4. handled with no send ever -> audited once, dropped
logs.clear(); wakes.clear()
spool_file("m4.json")
inboxd.watch_add("m4.json", "hello four")
os.remove(os.path.join(inboxd.PENDING, "m4.json"))
inboxd.reply_watch()
check("handled-without-reply is audited", any("reply missing" in l for l in logs), logs)

# 5. a send that predates the spool does not count
logs.clear(); wakes.clear()
inboxd._watch_save({"entries": {}, "used": []})
with open(inboxd.REPLY_LOG, "w") as f:
    f.write(json.dumps({"ts": time.time() - 3600, "ids": [1], "chars": 9}) + "\n")
spool_file("m5.json")
inboxd.watch_add("m5.json", "after the old send")
w = inboxd._watch_load()
w["entries"]["m5.json"]["spooled_at"] = time.time() - inboxd.REPLY_DEADLINE - 5
inboxd._watch_save(w)
check("stale send ignored -> wake", inboxd.reply_watch() == 1, len(wakes))

print(f"\n{'all passed' if not fail else str(fail) + ' FAILED'}")
sys.exit(1 if fail else 0)
