#!/usr/bin/env python3
"""tglisten.py — near-instant Telegram line.

Long-polls the bot and forwards each message the second it arrives, instead of waiting for
the 5-minute relay wake. Meant to be started by an agent during a turn and to run for a few
minutes, so the turn token it is given stays valid for the whole window.

  python3 tglisten.py --turn <X-Isomux-Turn> --seconds 240
  python3 tglisten.py --turn <X-Isomux-Turn> --test "synthetic message"

The 5-minute schedule stays as insurance: if this window closes, or the free pool is gated,
the relay picks up anything that arrived in between (tgwatch.py shares the offset file).

Exit codes: 0 delivered or nothing to do; 3 office API refused (token expired / no ancestry).
"""
import argparse
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ENV = "/home/isomux/.telegram.env"
OFF = "/home/isomux/.telegram.offset"
SOCK = "/home/isomux/.isomux/opencode/authority/authority.sock"
ROWAN = "agent-1787805242814-3igj"  # overridable with --to


def token():
    for line in open(ENV):
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip()
    sys.exit("no bot token")


def offset():
    try:
        return int(open(OFF).read().strip() or 0)
    except Exception:
        return 0


def save_offset(v):
    with open(OFF, "w") as f:
        f.write(str(v))


def poll(wait):
    q = urllib.parse.urlencode({"offset": offset() + 1, "timeout": wait,
                                "allowed_updates": '["message"]'})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{token()}/getUpdates?{q}",
                                timeout=wait + 20) as r:
        return json.load(r)


def _download(file_id, name_hint=""):
    import os, time
    d = "/home/isomux/tg-inbox"; os.makedirs(d, exist_ok=True)
    q = urllib.parse.urlencode({"file_id": file_id})
    with urllib.request.urlopen(f"https://api.telegram.org/bot{token()}/getFile?{q}", timeout=30) as r:
        j = json.load(r)
    if not j.get("ok"):
        return None
    fp = j["result"]["file_path"]
    ext = os.path.splitext(fp)[1] or os.path.splitext(name_hint or "")[1] or ".bin"
    out = os.path.join(d, f"tg-{int(time.time())}-{file_id[-8:]}{ext}")
    with urllib.request.urlopen(f"https://api.telegram.org/file/bot{token()}/{fp}", timeout=60) as r, open(out, "wb") as f:
        f.write(r.read())
    os.chmod(out, 0o600)
    return out


def forward(turn, text, to=ROWAN):
    """POST to the office over the authority socket, with the turn token."""
    body = text.encode()
    req = urllib.request.Request(
        f"http://isomux/api/agents/{to}/messages", data=body, method="POST",
        headers={"Content-Type": "text/plain", "X-Isomux-Turn": turn})
    # http.client cannot use a unix socket directly; shell out to curl, which can.
    import subprocess
    p = subprocess.run(
        ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}",
         "-X", "POST", f"http://isomux/api/agents/{to}/messages",
         "--unix-socket", SOCK,
         "-H", "Content-Type: text/plain",
         "-H", f"X-Isomux-Turn: {turn}",
         "--data-binary", text],
        capture_output=True, text=True, timeout=60)
    code = (p.stdout or "").strip()
    return code == "200", code


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--turn", required=True)
    ap.add_argument("--seconds", type=int, default=240)
    # Default 0: a duplicate off-host poller holds this bot token (see 2026-11-28
    # notes). Long polls lose the getUpdates conflict nearly every time, while
    # short polls win ~60% of the time, so poll short and often.
    ap.add_argument("--wait", type=int, default=0)
    ap.add_argument("--test")
    ap.add_argument("--to", default=ROWAN)
    a = ap.parse_args()

    if a.test:
        ok, code = forward(a.turn, a.test, a.to)
        print(("delivered " if ok else "refused ") + code)
        return 0 if ok else 3

    deadline = time.time() + a.seconds
    delivered = 0
    while time.time() < deadline:
        wait = max(0, min(a.wait, int(deadline - time.time())))
        try:
            d = poll(wait)
        except Exception as e:
            print(f"poll error: {e}", file=sys.stderr)
            time.sleep(0.5)
            continue
        ups = d.get("result") or []
        if not ups:
            time.sleep(1)  # timeout=0 returns instantly; pace the loop
            continue
        lines, last = [], offset()
        for u in ups:
            last = max(last, u.get("update_id", 0))
            m = u.get("message") or {}
            t = (m.get("text") or "").strip()
            who = (m.get("from") or {}).get("first_name") or "unknown"
            if t:
                lines.append(f"{who}: {t}"[:1500])
            else:
                fid=None; hint=""; kind=""
                if m.get("photo"): fid=m["photo"][-1]["file_id"]; kind="PHOTO"
                elif m.get("document"): fid=m["document"]["file_id"]; hint=m["document"].get("file_name") or ""; kind="FILE"
                elif m.get("voice") or m.get("audio") or m.get("video"):
                    k="voice" if m.get("voice") else ("audio" if m.get("audio") else "video")
                    fid=m[k]["file_id"]; kind="MEDIA"
                if fid:
                    path=_download(fid,hint); cap=(m.get("caption") or "").strip()
                    lines.append(f"{kind} from {who}: {path or 'download failed'}{(' caption: ' + cap) if cap else ''}")
        save_offset(last)
        if lines:
            ok, code = forward(a.turn, "\n".join(lines), a.to)
            if ok:
                delivered += 1
            else:
                with open("/home/isomux/tg.pending", "a") as f:
                    f.write("\n".join(lines) + "\n")
                print(f"forward refused ({code}); queued to tg.pending", file=sys.stderr)
                return 3
    print(f"window closed, {delivered} delivered")
    return 0


if __name__ == "__main__":
    sys.exit(main())
