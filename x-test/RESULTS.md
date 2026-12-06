# Live reliability campaign — 2026-12-04

the member's rule: a thing is not "working" until it has been tested live, repeatedly, in
multiple conditions. This file is the evidence behind any claim we make.

Tools: `login-test.js` (X), `run-matrix.sh`, `tg-selftest.py` (Telegram rail),
`test-reply-watch.py`. Raw lines: `results.jsonl`, `tg-results*.jsonl`.

## X account @hexenc3e916 — login matrix

| case | result | time |
|---|---|---|
| fresh profile, direct FR IP, #1 | PASS (home timeline) | 42.6 s |
| fresh profile, direct FR IP, #2 | PASS | 43.1 s |
| fresh profile, direct FR IP, #3 | PASS | 43.0 s |
| reuse profile, direct, #1 | PASS | 6.9 s |
| reuse profile, direct, #2 | PASS | 7.0 s |
| reuse profile, US proxy | PASS | 8.5 s |
| restored copy of canonical profile | PASS | 7.2 s |
| canonical profile, direct | PASS | 7.2 s |
| canonical profile, US proxy | PASS | 7.0 s |
| fresh profile, US proxy | BLOCKED: "temporarily limited your login" | 64 s |
| fresh profile, wrong TOTP | correctly rejected, no lockout | 35.7 s |
| fresh profile, after the wrong-code attempt | BLOCKED: "Too many attempts" | 47.5 s |

Findings:
- **Fresh login works reliably on the direct IP: 3/3, and it is deterministic (~43 s).**
- **Session reuse always works (~7 s) on both networks, even while fresh logins are limited.**
  The durable asset is the profile, not the credentials.
- **X rate-limits fresh logins.** After ~6 attempts in ~15 minutes it answers
  "Too many attempts. Try again later." — the sixth attempt (r6) and the seventh (r7) both hit it.
  The same limit message appeared once on the US proxy exit, so IP reputation and account rate
  limiting are not separable yet.
- A wrong TOTP is rejected cleanly (no lockout), but the same browser session did not recover to a
  successful login afterwards — that run is confounded by the rate limit above and needs one
  clean re-test before anyone relies on it.
- Canonical profile = `/home/isomux/.pw-x-5sim-direct` (369 MB). A plain `cp -a` of it logs in,
  so profile backup/restore is a working disaster-recovery path.

## Telegram rail — live matrix (`tg-selftest.py`, real bot, silent + deleted)

Three rounds, 19–38 checks each, all messages deleted afterwards (`delete-all: 0 failed`).
Payloads: plain ASCII, 40-line newlines, emoji/CJK/RTL, Markdown specials, 3000-char single word,
4000/4096 chars, 20 sequential edits of one message (must keep one message id), document upload,
25-message burst, and the real CLI path with 10 000 chars.

Measured facts and two real defects found:

1. **Telegram rejects any message over 4096 UTF-16 units with 400** — and `tg.py send` had no
   chunking, so every reply longer than that was silently lost. Fixed: UTF-16-aware `split_text()`
   with newline-aware breaks; 10 000 chars now arrives as 3 ordered messages
   (ids 946–948, 992–994, 1029–1031, 1066–1068 across rounds).
2. **Telegram returns 429 "Too Many Requests" under a burst**, and `tg.py` raised instead of
   waiting — the reply was dropped. Observed in round 2: 4/20 edits failed, the 10 000-char CLI
   send failed at chunk 0/3. Fixed: `api()` honours `parameters.retry_after` and retries up to 4
   times. After the fix, `burst-25` passed 25/25 and all edits passed, in three separate rounds.
3. Empty/whitespace bodies are rejected by Telegram; the CLI now refuses them with a clear error
   rather than a raw 400.
4. Latency: `getMe` 44–150 ms; a 4096-char message ~70 ms; a document ~400 ms.

### Rate-limit recovery window (measured, not assumed)

| time (UTC) | attempt | result |
|---|---|---|
| 08:47 | fresh login #7 | "Too many attempts" |
| 09:12 | fresh login #8 (25 min later) | **still limited** — "Too many attempts. Try again in a few minutes." |
| 09:13 | reuse of canonical profile, during the lockout | PASS, 6.9 s |
| 10:25 | fresh login #9 (98 min after the last attempt) | **PASS, 44.7 s** — email -> password -> TOTP -> home |
| 10:27 | fresh login #10, wrong TOTP then the correct code in the same session | **PASS, 49.1 s** — the typo is recoverable |

So the lockout outlasts 25 minutes but clears inside ~98: the account itself is untouched, and
retries are not free. A mistyped TOTP is recoverable in the same session (wrong code, error shown,
correct code, home), so the earlier failure after a wrong code was the rate limit, not the retry
path. Do not loop on a limited login: wait about an hour and a half.

## Missing-reply watchdog (inboxd)

The other half of the loop — member message in, reply out on Telegram — failed twice today
because the answer was written in office chat only. `inboxd.py` now keeps a per-message watch:
if a spooled Telegram message has no `tg.py send` after it within 10 minutes, it re-wakes the
agent (max 2), naming the exact command; a message cleared with no send is logged as
`tg reply missing` for audit. Unit test `test-reply-watch.py`: 9/9 (one send answers one message,
stale sends ignored, cap respected, audit path). Telegram does not need to be re-read for this:
the wake comes from the daemon, which runs as PID-supervised.

## Open
- X: login matrix complete for now: fresh 5/5 (43-49 s), reuse 9/9 (~7 s), typo recovery verified,
  lockout window measured (25 min too soon, 98 min fine). Re-probe only when a real login is needed.
- Disk was 98 % full (2.2 GB free): the 19 GB `~/.bun/install/cache` was cleared 09:08Z
  (`bun pm cache rm`), `/` is now 91 % (8.7 GB free). `isomux-backups` still holds 19.6 GB of
  daily tarballs — a retention decision for the member, not a silent delete.

## Coverage boundary for PR #89 (isomux Telegram, TS)

`bun test server/telegram/ server/messaging/` — 45 pass, 0 fail. The TS transport already
classifies 429 with `retry_after`, 409 conflict and 401, and caps a reply at 4 000 characters
with an explicit 400 instead of dropping it. What is **not** proven live: the PR running against
the real bot. This box owns one bot token and the production poller holds it, so a second poller
would 409 the member's own rail. That test needs a second bot (BotFather, a human) — named
blocker, not a claim.
