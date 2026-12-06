#!/usr/bin/env python3
"""notify.py — reach the member's phone.

Rails, in order of preference:
  1. SMS through the carrier's email-to-SMS gateway (free, no account).
     Live gateways tested 2026-11-28: tmomail.net (T-Mobile), email.uscc.net (US Cellular).
     Dead: vtext.com (decommissioned), txt.att.net (no MX), msg.fi.google.com (not a Fi number).
  2. Plain email, which always works.

Rules this tool enforces so the rail does not become a nuisance:
  - one SMS per invocation, to the gateways only, never a blast
  - a cooldown file: refuses to send more than MAX_PER_DAY SMS
  - hard length cap, because SMS gateways split or drop long bodies
  - every send is appended to notify.log with the rail and the outcome

Usage:
  python3 notify.py "short message"
  python3 notify.py --email-only "longer message"
"""
import datetime
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
PHONE = "15052346275"                      # member's number, digits only
GATEWAYS = ["tmomail.net", "email.uscc.net"]
EMAIL = "dima@darkhipo.info"
FROM = "Rowan <rowan@darkhipo.info>"
SEND = os.path.join(HERE, "mail", "send.py")
LOG = os.path.join(HERE, "notify.log")
COOLDOWN = os.path.join(HERE, ".notify-count")
MAX_PER_DAY = 3
SMS_CHARS = 480                            # 3 concatenated parts; gateways truncate past this


def recent_sends():
    today = datetime.date.today().isoformat()
    if not os.path.exists(COOLDOWN):
        return 0, today
    try:
        d, n = open(COOLDOWN).read().split()
        return (int(n) if d == today else 0), today
    except Exception:
        return 0, today


def bump(n, today):
    with open(COOLDOWN, "w") as f:
        f.write(f"{today} {n}")


def send(to, subject, body):
    cmd = [sys.executable, SEND, "--to", to, "--from", FROM, "--body", body]
    if subject:
        cmd += ["--subject", subject]
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    out = (p.stdout or "").strip().splitlines()
    ok = p.returncode == 0 and any("sent to" in l.lower() for l in out)
    return ok, (out[-1][:120] if out else (p.stderr or "")[-120:])


def log(line):
    with open(LOG, "a") as f:
        f.write(datetime.datetime.now().isoformat(timespec="seconds") + " " + line + "\n")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    email_only = "--email-only" in sys.argv
    if not args:
        sys.exit("usage: notify.py [--email-only] \"message\"")
    msg = " ".join(args)[:SMS_CHARS]

    if not email_only:
        n, today = recent_sends()
        if n < MAX_PER_DAY:
            landed = []
            for gw in GATEWAYS:
                ok, detail = send(f"{PHONE}@{gw}", "", msg)
                log(f"sms {gw} {'ok' if ok else 'fail'} {detail}")
                if ok:
                    landed.append(gw)
            if landed:
                bump(n + 1, today)
                print(f"sms accepted by: {', '.join(landed)}")
                return
            print("sms: no gateway accepted; falling back to email")

    ok, detail = send(EMAIL, "Office note", msg)
    log(f"email {'ok' if ok else 'fail'} {detail}")
    print(f"email {'sent' if ok else 'FAILED'}: {detail}")


if __name__ == "__main__":
    main()
