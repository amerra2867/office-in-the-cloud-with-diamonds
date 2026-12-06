#!/usr/bin/env python3
"""ask_tg.py — put a decision on Telegram, where the member actually reads.

The office's asks (and secret requests) do NOT surface on Telegram; they live in the office UI.
The member asked twice for decisions we had already opened as asks, and dismissed one he never saw.
This wrapper is the fix: one message, numbered options, a recommended pick, and a reminder that a
reply with the number is enough.

  python3 /home/isomux/ask_tg.py "Question one line?" "Option A" "Option B" [--pick 1] [--note "why"]

It prints the same text to stdout so the caller can log it. It does not create or close an Isomux
ask; do that separately, so the record stays in the office and the nudge lands on Telegram.
"""
import argparse
import subprocess
import sys

SELF_CHECK = "/home/isomux/rowan-watch/self-check.py"

TG = "/home/isomux/tg.py"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("question")
    ap.add_argument("options", nargs="+")
    ap.add_argument("--pick", type=int, default=1, help="1-based recommended option")
    ap.add_argument("--note", default="", help="one line of context, optional")
    ap.add_argument("--context", default=None, help="file holding the situation for the self-check")
    ap.add_argument("--force", default="", help="why this really needs the member, bypassing the self-check")
    a = ap.parse_args()

    # The member's rule: before delegating, another model says whether the office
    # can just do it. A "do_it" verdict blocks the card unless --force names the
    # reason only he can satisfy.
    if not a.force:
        check = subprocess.run(
            [sys.executable, SELF_CHECK, "--ask", a.question]
            + (["--context", a.context] if a.context else []),
            capture_output=True, text=True, timeout=180,
        )
        verdict = (check.stdout or "").strip()
        if check.returncode == 3:
            sys.stderr.write(verdict + "\nThis is ours to do; no card was sent. Use --force \"<reason>\" if it truly needs him.\n")
            return 2
        if check.returncode == 2:
            sys.stderr.write(
                verdict
                + "\nThe check could not run, so no card was sent: a delegation that skips the check is the thing to avoid."
                + " Write rowan-watch/SITUATION.md or pass --context, or use --force \"<reason>\".\n"
            )
            return 2
    else:
        sys.stderr.write(f"self-check bypassed: {a.force}\n")

    lines = [f"DECISION — {a.question}", ""]
    for i, opt in enumerate(a.options, 1):
        mark = "  ← my pick" if i == a.pick else ""
        lines.append(f"{i}. {opt}{mark}")
    if a.note:
        lines += ["", a.note]
    lines += ["", "Reply with a number (or just say it in your own words). I'll act on it."]
    text = "\n".join(lines)

    cmd = [sys.executable, "/home/isomux/tg_cards.py", a.question] + a.options + ["--pick", str(a.pick)]
    if a.note:
        cmd += ["--note", a.note]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    # tg_cards prints "ask <id> message <n>"; it never prints the word "sent", so the old
    # check reported a failure for every card that went out.
    if r.returncode != 0 or "message" not in (r.stdout or "").lower():
        sys.stderr.write(f"telegram send failed: {r.stdout} {r.stderr}\n")
        return 1
    print(text)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
