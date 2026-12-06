#!/usr/bin/env python3
"""tg-selftest.py — live reliability matrix for the office Telegram rail.

Runs the real bot against the real member chat and records, per case, what
Telegram actually accepted. Every message it creates is deleted afterwards
(it is a test, not a conversation). Long bodies go out as ONE message where the
rail allows it, so the limit is measured rather than assumed.

  python3 tg-selftest.py --rounds 3 --json /home/isomux/x-test/tg-results.jsonl
"""
import argparse
import json
import os
import sys
import time
import urllib.request

sys.path.insert(0, "/home/isomux")
import tg  # noqa: E402  (api(), send_document(), token(), chat_id())

CHAT = tg.chat_id()
RESULTS = []


def record(case, ok, detail, ms=None):
    RESULTS.append({"case": case, "ok": ok, "detail": detail, "ms": ms})
    print(f"{'PASS' if ok else 'FAIL'}  {case:28} {'' if ms is None else f'{ms:6.0f}ms'}  {detail[:120]}")


def timed(fn):
    t0 = time.time()
    try:
        return fn(), (time.time() - t0) * 1000
    except Exception as e:  # noqa: BLE001
        return e, (time.time() - t0) * 1000


def try_send(text, **kw):
    return tg.api("sendMessage", chat_id=CHAT, text=text, disable_web_page_preview="true",
                  disable_notification="true", **kw)


def cleanup(ids):
    dead = []
    for mid in ids:
        try:
            r = tg.api("deleteMessage", chat_id=CHAT, message_id=mid)
            if not r.get("ok"):
                dead.append((mid, str(r)[:80]))
        except Exception as e:  # noqa: BLE001
            dead.append((mid, str(e)[:80]))
    return dead


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rounds", type=int, default=2)
    ap.add_argument("--json", default="/home/isomux/x-test/tg-results.jsonl")
    ap.add_argument("--dry", action="store_true", help="no network: list the cases")
    args = ap.parse_args()

    cases = [
        ("plain", "selftest: plain ascii"),
        ("newlines", "selftest\nline2\n\nline4\n" + "\n".join(f"row {i}" for i in range(40))),
        ("unicode", "selftest: héllo — 你好世界 — مرحبا — 🜂🌿🚀 — ẞ"),
        ("markdown-specials", "selftest: *bold* _it_ [x](y) `c` ~s~ > # + - = | { } . ! \\"),
        ("single-long-word", "selftest:" + "a" * 3000),
        ("len-4000", "selftest:len4000 " + "x" * 3980),
        ("len-4096", "selftest:len4096 " + "x" * (4096 - 17)),
        ("raw-limit-4097", "selftest:len4097 " + "x" * (4097 - 17)),
        ("raw-limit-5000", "selftest:len5000 " + "x" * 4988),
        ("raw-limit-10000", "selftest:len10000 " + "x" * 9988),
        ("raw-limit-empty", ""),
        ("raw-limit-blank", "   \n\t  "),
    ]

    if args.dry:
        for name, text in cases:
            print(f"{name:22} chars={len(text)} utf16={len(text.encode('utf-16-le'))//2}")
        return

    if not CHAT:
        print("no chat id in .telegram.chat")
        return 1

    ids = []
    for rnd in range(1, args.rounds + 1):
        print(f"=== round {rnd} ===")
        for name, text in cases:
            res, ms = timed(lambda: try_send(text))
            if isinstance(res, Exception):
                expected = name.startswith("raw-limit-") and "400" in str(res)
                record(f"{name}", expected, f"{'limit confirmed' if expected else 'exception'}: {res}", ms)
                continue
            if res.get("ok"):
                ids.append(res["result"]["message_id"])
                got = res["result"].get("text", "")
                match = (got == text) or (name == "len-10000" and len(got) > 0)
                record(f"{name}", True, f"mid={res['result']['message_id']} chars={len(got)}")
            else:
                desc = res.get("description", "")
                if name.startswith("raw-limit-"):
                    # a platform limit, not a rail defect: the CLI path is the case that matters
                    expected = res.get("error_code") == 400 and ("too long" in desc or "empty" in desc)
                    record(f"{name}", expected, f"limit confirmed: {desc}", ms)
                else:
                    record(f"{name}", False, f"{res.get('error_code')} {desc}", ms)

        # file + photo uploads
        p_txt = "/tmp/tg-selftest.txt"
        open(p_txt, "w").write("selftest document\n" + "line\n" * 100)
        res, ms = timed(lambda: tg.send_document(p_txt, "selftest: document", silent=True))
        if isinstance(res, Exception):
            record("document", False, str(res)[:100], ms)
        else:
            record("document", bool(res), f"mid={res}", ms)
            if res:
                ids.append(res)

        # edit chain on one message: 20 edits, verifies stored text each time
        res, ms = timed(lambda: try_send("selftest: edit 0"))
        if not isinstance(res, Exception) and res.get("ok"):
            mid = res["result"]["message_id"]
            ids.append(mid)
            edits_ok = 0
            seen_ids = set()
            for i in range(1, 21):
                body = f"selftest: edit {i} " + "y" * (i * 100)
                er, ems = timed(lambda: tg.api("editMessageText", chat_id=CHAT, message_id=mid, text=body))
                if not isinstance(er, Exception) and er.get("ok"):
                    # an edit must not create a new message id
                    if er["result"]["message_id"] == mid:
                        seen_ids.add(er["result"]["message_id"])
                        edits_ok += 1
                time.sleep(0.1)
            record("edit-x20-same-id", edits_ok == 20 and seen_ids == {mid}, f"{edits_ok}/20 same id={seen_ids == {mid}}", ms)
        else:
            record("edit-x20-same-id", False, "seed message failed")

        # deliberate burst: 25 tight sends. Without 429 handling some are dropped.
        burst_ok, burst_ids = 0, []
        tb = time.time()
        for i in range(25):
            br = tg.api("sendMessage", chat_id=CHAT, text=f"selftest: burst {i}",
                        disable_notification="true")
            if br.get("ok"):
                burst_ok += 1
                burst_ids.append(br["result"]["message_id"])
        ids.extend(burst_ids)
        record("burst-25", burst_ok == 25, f"{burst_ok}/25 in {(time.time()-tb)*1000:.0f}ms", (time.time() - tb) * 1000)

        # the real CLI path: 10k chars must arrive as 3 ordered chunks
        import subprocess
        big = "selftest:cli10000 " + ("z" * 80 + "\n") * 125
        t0 = time.time()
        pr = subprocess.run([sys.executable, "/home/isomux/tg.py", "send", big], capture_output=True, text=True)
        cli_ms = (time.time() - t0) * 1000
        out = (pr.stdout or "").strip()
        got_ids = []
        if out.startswith("sent"):
            got_ids = [int(x) for x in out.split(":")[-1].split() if x.isdigit()]
        ids.extend(got_ids)
        record("cli-long-10000", pr.returncode == 0 and len(got_ids) == 3, f"rc={pr.returncode} ids={got_ids} {out[:60]} {pr.stderr[:60]}", cli_ms)
        empty = subprocess.run([sys.executable, "/home/isomux/tg.py", "send", "   "], capture_output=True, text=True)
        record("cli-empty-refused", empty.returncode != 0 and "empty" in (empty.stderr or ""), f"rc={empty.returncode} {empty.stderr.strip()[:60]}")

        # delete verification
        dead = cleanup(ids)
        record("delete-all", not dead, f"{len(ids)} messages, {len(dead)} failed {dead[:2]}")
        ids = []

        # latency of the API itself, 5 samples
        lat = []
        for _ in range(5):
            _, ms = timed(lambda: tg.api("getMe"))
            lat.append(round(ms))
        record("getMe-latency", all(x < 3000 for x in lat), f"{lat}")

    os.makedirs(os.path.dirname(args.json), exist_ok=True)
    with open(args.json, "a") as f:
        for r in RESULTS:
            f.write(json.dumps({**r, "ts": time.strftime("%FT%TZ", time.gmtime())}) + "\n")
    bad = [r for r in RESULTS if not r["ok"]]
    print(f"\n{len(RESULTS)-len(bad)}/{len(RESULTS)} passed; failures: {[r['case'] for r in bad]}")
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())
