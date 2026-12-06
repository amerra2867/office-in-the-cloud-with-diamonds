#!/usr/bin/env python3
"""stall-sweep.py — catch OpenCode turn stalls and re-drive them with context.

An OpenCode stall kills the turn and consumes the message: the agent never replies and the
operator is told "Send your message again". This sweep looks for exactly that state — a session
whose newest entry is an incoming message older than a grace period, with no reply after it — and
re-sends that message with the error text and resume instructions.
It also catches safety-hook kills: when the newest session entry is a "BLOCKED by
Isomux safety hooks" refusal, the turn was interrupted mid-flight; the sweep
re-drives the agent with the refusal verbatim as the stated cause plus the
recovery patterns (2 attempts, then stop).

Usage:
  stall-sweep.py                 # dry run: print what it would retry
  stall-sweep.py --send          # actually re-send
  stall-sweep.py --agents a,b    # restrict to agent ids
Env: ISOMUX_TURN must carry the live turn handle.
"""
import argparse, json, os, subprocess, sys, time

SOCK = "/home/isomux/.isomux/opencode/authority/authority.sock"
STATE = "/home/isomux/rowan-watch/stall-retry-state.json"
GRACE_S = 120        # a message unanswered for 2+ minutes is a candidate
STALE_S = 7200       # ...but ignore anything older than 2 hours
MAX_ATTEMPTS = 3     # retry the same stalled message up to 3 times
RETRY_SPACING_S = 420  # ...with at least 7 minutes between attempts
DEFAULT_AGENTS = [
    "agent-1787805242814-3igj",  # Rowan
    "agent-1788572001021-sbea",  # Ledger
    "agent-1795831033041-wpkj",  # Telegram Relay
]
RETRY = (
    "[retry after stall] Your previous turn ended with: \"The OpenCode server stopped responding "
    "during this turn.\" That is a known global server stall on this host, not a model refusal and "
    "not your mistake. Resume from the last thing you actually wrote or did; do not repeat finished "
    "steps. If the task is long, do the next single step only, write its result down, and stop. "
    "Original message follows.\n\n"
)


HOOK_RETRY = (
    "[unblock after safety-hook refusal] Your previous turn was interrupted by the Isomux "
    "safety hooks - not a model or quota problem. Refusal, verbatim (the cause): \"{refusal}\". "
    "The hook refuses any bash it cannot bind to an explicit safe path: rg/find/grep over the "
    "office root or an unquoted glob there, pathless commands (bare ps/pgrep/printenv), and "
    "subagents whose first move searches '.'. Recovery: cd into an explicit dir first; every "
    "repo-wide rg carries --glob '!**/secrets/**'; give subagents a task dir that is not the "
    "office root and a hook-safe first line. Resume the task from your last completed step; do "
    "not repeat finished work; if a subagent died, respawn it with those rules in its prompt."
)


def call(path, method="GET", body=None):
    turn = os.environ.get("ISOMUX_TURN", "")
    cmd = ["curl", "-sS", "-X", method, f"http://isomux{path}",
           "--unix-socket", SOCK, "-H", f"X-Isomux-Turn: {turn}",
           "-H", "Content-Type: text/plain"]
    if body is None:
        return json.loads(subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout or "{}")
    cmd += ["--data-binary", body]
    out = subprocess.run(cmd, capture_output=True, text=True, timeout=30).stdout
    try:
        return json.loads(out)
    except ValueError:
        return {"raw": out}


def sessions(agent):
    r = call(f"/api/agents/{agent}/logs?limit=5")
    return r.get("sessions") or r.get("items") or []


def roster():
    """Live agents we can reach, with their busy flag. Adds coverage beyond DEFAULT_AGENTS."""
    out = {}
    try:
        r = call("/agents")
        items = r if isinstance(r, list) else (r.get("agents") or [])
        for a in items:
            if a.get("backRoom") or not a.get("id"):
                continue
            out[a["id"]] = bool(a.get("inFlightTurn") or a.get("pendingPrompt"))
    except Exception:
        pass
    return out


def session_entries(agent, sid):
    r = call(f"/api/agents/{agent}/logs?session={sid}&tier=full&limit=60")
    return r.get("entries") or []


def load_state():
    try:
        return json.load(open(STATE))
    except (OSError, ValueError):
        return {}


def save_state(s):
    os.makedirs(os.path.dirname(STATE), exist_ok=True)
    json.dump(s, open(STATE, "w"), indent=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--send", action="store_true")
    ap.add_argument("--agents", default="")
    args = ap.parse_args()
    agents = [a.strip() for a in args.agents.split(",") if a.strip()]
    busy = roster()
    state = load_state()
    if not agents:
        # Proxy call budget is 32 per turn: always sweep the critical three, plus a rotating
        # window of 5 other live agents, so the rest are covered within a few ticks.
        extra = [a for a in busy if a not in DEFAULT_AGENTS]
        cursor = int(state.get("_cursor", 0))
        window = [extra[(cursor + i) % len(extra)] for i in range(min(5, len(extra)))] if extra else []
        state["_cursor"] = (cursor + 5) % max(1, len(extra))
        agents = DEFAULT_AGENTS + window
    now = time.time()
    acted = 0
    for agent in agents:
        if busy.get(agent) and agent not in DEFAULT_AGENTS:
            continue
        try:
            ss = sessions(agent)
        except Exception as e:
            print(f"{agent}: logs unavailable ({e})")
            continue
        if not ss:
            continue
        sid = ss[0].get("sessionId") or ss[0].get("id")
        if not sid:
            continue
        try:
            entries = session_entries(agent, sid)
        except Exception as e:
            print(f"{agent}: session unreadable ({e})")
            continue
        if not entries:
            continue
        last = entries[-1]
        kind = last.get("kind") or last.get("role") or ""
        ts = (last.get("timestamp") or 0) / 1000.0
        age = now - ts
        # Hook-kill unblocker: the newest entry is a safety-hook refusal -> the turn was
        # interrupted and died without the cause reaching the agent. Re-drive with it.
        text = last.get("text") or last.get("content") or ""
        if kind == "system" and "BLOCKED by Isomux safety hooks" in text:
            if not (GRACE_S <= age <= STALE_S):
                continue
            key = f"{agent}:{sid}:hook:{last.get('entryId') or ts}"
            prev = state.get(key) or {}
            attempts = prev.get("attempts", 1 if prev else 0)
            if attempts >= 2:
                print(f"{agent}: hook-kill already retried {attempts}x - skip")
                continue
            if prev and now - prev.get("at", 0) < RETRY_SPACING_S:
                print(f"{agent}: hook retry too soon - skip")
                continue
            print(f"{agent}: HOOK-KILLED {int(age)}s - attempt {attempts + 1}/2")
            if args.send:
                body = HOOK_RETRY.format(refusal=text[:220])
                res = call(f"/api/agents/{agent}/messages", "POST", body)
                state[key] = {"at": int(now), "attempts": attempts + 1, "session": sid, "reply": str(res)[:200]}
                save_state(state)
                print(f"{agent}: hook-unblock sent -> {str(res)[:120]}")
                acted += 1
            continue
        if kind not in ("user_message", "agent_inbound", "api_token_inbound"):
            continue
        if not (GRACE_S <= age <= STALE_S):
            continue
        key = f"{agent}:{sid}:{last.get('entryId') or last.get('id') or ts}"
        prev = state.get(key) or {}
        attempts = prev.get("attempts", 1 if prev else 0)
        if attempts >= MAX_ATTEMPTS:
            print(f"{agent}: already retried {attempts}x ({int(age)}s old) - skip")
            continue
        if prev and now - prev.get("at", 0) < RETRY_SPACING_S:
            print(f"{agent}: retry {attempts}/{MAX_ATTEMPTS} too soon ({int(now - prev.get('at', 0))}s) - skip")
            continue
        low = text.lower()
        # Heartbeats and cron ticks repeat on their own; re-driving them just burns turns.
        # Its own retry prefix, and a provider refusal, both mean a retry cannot help:
# the first would loop on itself, the second fails for quota, not for a stall.
        if any(
            k in low
            for k in (
                "heartbeat", "[schedule", "scheduled,", "graph pulse", "graph-pulse",
                "stall sweep", "[retry after stall]", "free usage limit reached",
                "refused the request",
            )
        ):
            print(f"{agent}: stalled on a heartbeat - skipping (it will tick again)")
            continue
        print(f"{agent}: STALLED {int(age)}s on {sid} - attempt {attempts + 1}/{MAX_ATTEMPTS} - would retry: {text[:90]!r}")
        if args.send:
            body = RETRY + text
            res = call(f"/api/agents/{agent}/messages", "POST", body)
            state[key] = {"at": int(now), "attempts": attempts + 1, "session": sid, "reply": str(res)[:200]}
            save_state(state)
            print(f"{agent}: retried -> {str(res)[:120]}")
            acted += 1
    save_state(state)
    print(f"done: {acted} retr{'y' if acted == 1 else 'ies'} sent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
