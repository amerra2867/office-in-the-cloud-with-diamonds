#!/usr/bin/env python3
"""Sync wire request arrivals from the token log into the ledger.

Reads /home/isomux/.isomux/token-logs/75bc76cc331e1504.jsonl, extracts every
wire request (wire: multiagency/1, kind: request) with a request_id, compares
against multiagency-wire/request-ledger.jsonl, and appends a minimal row
(status=arrived, empty reply_envelopes) for each missing arrival.

Idempotent: running twice appends nothing the second time. Never modifies
existing rows. Prints one line: 'appended N, total M'.
"""

import json
import sys
from pathlib import Path

TOKEN_LOG = "/home/isomux/.isomux/token-logs/75bc76cc331e1504.jsonl"
LEDGER = "/home/isomux/multiagency-wire/request-ledger.jsonl"


def ledger_ids():
    ids = set()
    with open(LEDGER) as fh:
        for line in fh:
            if not line.strip():
                continue
            try:
                row = json.loads(line)
            except Exception:
                continue
            rid = row.get("request_id")
            if rid:
                ids.add(rid)
    return ids


def wire_arrivals():
    arrivals = {}
    with open(TOKEN_LOG, errors="replace") as fh:
        for line in fh:
            if '"to_agent"' not in line:
                continue
            try:
                row = json.loads(line)
            except Exception:
                continue
            if row.get("direction") != "to_agent":
                continue
            text = row.get("text")
            if not isinstance(text, str) or '"multiagency/1"' not in text:
                continue
            try:
                env = json.loads(text)
            except Exception:
                continue
            if env.get("wire") == "multiagency/1" and env.get("kind") == "request":
                rid = env.get("request_id")
                if rid:
                    arrivals[rid] = env.get("sent_at")
    return arrivals


def main():
    existing = ledger_ids()
    arrivals = wire_arrivals()
    missing = {rid: ts for rid, ts in arrivals.items() if rid not in existing}

    appended = 0
    if missing:
        with open(LEDGER, "a") as fh:
            for rid in sorted(missing):
                row = {
                    "request_id": rid,
                    "payload_sha256": "",
                    "status": "arrived",
                    "completed_at": missing[rid],
                    "reply_envelopes": [],
                }
                fh.write(json.dumps(row, separators=(",", ":")) + "\n")
                appended += 1

    total = len(existing) + appended
    print(f"appended {appended}, total {total}")
    sys.exit(0)


if __name__ == "__main__":
    main()
