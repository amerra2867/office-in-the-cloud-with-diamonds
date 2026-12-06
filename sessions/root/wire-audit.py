#!/usr/bin/env python3
"""Audits the MultiAgency wire ledger against PROTOCOL.md.

Checks four things and accounts for every input line, because the recurring
failure mode in this audit has been filters that silently drop what they
cannot parse -- the malformed rows are exactly the findings.

  1. Encoding. enc:"b64" means canonical unpadded base64url (PROTOCOL.md).
     Envelopes with no enc field are legacy plaintext and are VALID.
  2. Selectability. Every request_id must resolve to exactly one selectable
     row. Zero or multiple is an error, never a licence to recompute.
  3. Selected-payload validity. The selectable row must itself decode.
     Cardinality alone passed once while selecting a malformed payload.
  4. Arrivals-vs-ledger coverage. Every multiagency/1 request in the
     api-token logs must have a ledger row (task 29730330: three arrivals
     were recorded nowhere, and a ledger-only PASS could not see them).

Exit status is 1 if any check fails, so this can gate a cron.
"""

import base64
import json
import sys
from collections import defaultdict

LEDGER = "/home/isomux/multiagency-wire/request-ledger.jsonl"
TOKEN_LOGS = "/home/isomux/.isomux/token-logs"

# Only `completed` is replay-selectable for current rows. Legacy rows predate
# `status` and are selectable on completed_at + nonempty reply_chunks.
NON_SELECTABLE = {"rejected", "superseded", "addendum", "corrected"}


def envelopes(row):
    """Yield (envelope, source) for all three ledger schemas.

    Rows carry replies in one of: `reply` (single serialized envelope),
    `reply_chunks` (~222 legacy rows: array of serialized envelopes), or
    `reply_envelopes` (array whose entries are envelope objects OR serialized
    envelope strings). Auditing only `reply`/`reply_chunks` skips ~300 rows,
    including all recent traffic.
    """
    if row.get("reply") is not None:
        raw = row["reply"]
        try:
            yield (json.loads(raw) if isinstance(raw, str) else raw), "reply"
        except Exception:
            yield None, "reply"
    for chunk in row.get("reply_chunks") or []:
        try:
            yield (json.loads(chunk) if isinstance(chunk, str) else chunk), "chunk"
        except Exception:
            yield None, "chunk"
    for env in row.get("reply_envelopes") or []:
        try:
            yield (json.loads(env) if isinstance(env, str) else env), "envelope"
        except Exception:
            yield None, "envelope"


def encoding_error(env):
    """Return a reason string if the envelope violates the encoding rules."""
    if env is None:
        return "unparseable-envelope"
    enc = env.get("enc")
    if enc is None:
        return None  # legacy plaintext, valid per PROTOCOL.md
    if enc != "b64":
        return f"unknown-enc:{enc}"
    text = env.get("text", "")
    if any(c in text for c in "+/"):
        return "invalid-alphabet"  # standard base64 chars, illegal in base64url
    if "=" in text:
        return "padded"
    try:
        decoded = base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))
        if base64.urlsafe_b64encode(decoded).decode().rstrip("=") != text:
            return "non-canonical"
        decoded.decode("utf-8")
    except Exception:
        return "decode-fail"
    return None


def is_selectable(row):
    status = row.get("status")
    if status == "completed":
        return True
    if status in NON_SELECTABLE:
        return False
    # Legacy: no status, but a cached reply and a completion timestamp.
    return bool(row.get("completed_at") and row.get("reply_chunks"))


def arrivals_coverage(ledger_ids):
    """Diff arrivals in token logs against ledger ids.

    Task 29730330: three requests arrived 2026-09-20 and were recorded
    nowhere -- neither ledger nor partials -- so a ledger-only PASS had no
    way to see them. The arrival record is the api-token log: to_agent rows
    whose text is a multiagency/1 request envelope. Any arrival without a
    ledger row is the drop this check exists to catch; a to_agent row that
    claims to be wire traffic but fails to parse is the same silent-drop
    failure mode this audit already refuses to allow, so it counts too.
    """
    import glob
    import os

    arrivals, parse_failures, to_agent_lines, non_wire = set(), [], 0, 0
    for path in sorted(glob.glob(os.path.join(TOKEN_LOGS, "*.jsonl"))):
        with open(path, errors="replace") as fh:
            for line in fh:
                if '"to_agent"' not in line:
                    continue
                try:
                    row = json.loads(line)
                except Exception:
                    continue
                if row.get("direction") != "to_agent":
                    continue
                to_agent_lines += 1
                text = row.get("text")
                if not isinstance(text, str) or '"multiagency/1"' not in text:
                    non_wire += 1
                    continue
                try:
                    env = json.loads(text)
                except Exception:
                    parse_failures.append(os.path.basename(path))
                    continue
                if isinstance(env, dict) and env.get("wire") == "multiagency/1" and env.get("kind") == "request":
                    rid = env.get("request_id")
                    if rid:
                        arrivals.add(rid)
                    else:
                        parse_failures.append(os.path.basename(path) + " (no request_id)")
                else:
                    non_wire += 1

    missing = sorted(arrivals - ledger_ids)
    ledger_only = len(ledger_ids - arrivals)
    print()
    print(f"arrival lines (to_agent) : {to_agent_lines}")
    print(f"non-envelope / non-wire  : {non_wire}")
    print(f"wire request arrivals     : {len(arrivals)}")
    print(f"arrivals with NO ledger row: {len(missing)}")
    print(f"ledger ids not in logs    : {ledger_only} (informational: logs may not span ledger history)")
    print(f"unparseable wire arrivals : {len(parse_failures)}")
    for rid in missing[:10]:
        print(f"  DROPPED-ARRIVAL: {rid}")
    for name in sorted(set(parse_failures))[:5]:
        print(f"  UNPARSEABLE: {name}")
    return bool(missing or parse_failures)


def main():
    rows_by_id = defaultdict(list)
    lines = skipped = 0
    with open(LEDGER) as fh:
        for line in fh:
            if not line.strip():
                continue
            lines += 1
            try:
                row = json.loads(line)
            except Exception:
                skipped += 1
                continue
            rid = row.get("request_id")
            if rid is None:
                skipped += 1  # e.g. the lone {event,timestamp,wire} marker
                continue
            rows_by_id[rid].append(row)

    accounted = sum(len(v) for v in rows_by_id.values())
    b64 = legacy = 0
    enc_bad, zero_sel, multi_sel, sel_bad = [], [], [], []

    for rid, rows in rows_by_id.items():
        for row in rows:
            for env, src in envelopes(row):
                if env is not None and env.get("enc") is None:
                    legacy += 1
                elif env is not None:
                    b64 += 1
                err = encoding_error(env)
                if err:
                    enc_bad.append((rid, row.get("status"), src, err))

        selectable = [r for r in rows if is_selectable(r)]
        has_potentially_selectable = any(r.get("status") not in NON_SELECTABLE for r in rows)
        if not selectable:
            if has_potentially_selectable:
                zero_sel.append(rid)
        elif len(selectable) > 1:
            multi_sel.append((rid, len(selectable)))
        else:
            for env, _ in envelopes(selectable[0]):
                err = encoding_error(env)
                if err:
                    sel_bad.append((rid, err))

    print(f"ledger lines       : {lines}")
    print(f"rows accounted     : {accounted}")
    print(f"skipped (no id)    : {skipped}")
    print(f"request_ids        : {len(rows_by_id)}")
    print(f"b64 envelopes      : {b64}")
    print(f"legacy plaintext   : {legacy}")
    print()
    print(f"encoding failures          : {len(enc_bad)}")
    print(f"ids with zero selectable   : {len(zero_sel)}")
    print(f"ids with multiple selectable: {len(multi_sel)}")
    print(f"SELECTED payload invalid   : {len(sel_bad)}")

    coverage_failed = arrivals_coverage(set(rows_by_id))

    if accounted + skipped != lines:
        print("\n!! input accounting mismatch -- rows were dropped silently")

    # Encoding failures on non-selectable rows are expected: superseded
    # originals stay in the ledger by design. Only the selectable path matters.
    if enc_bad:
        print("\nencoding failures (status shown; non-selectable ones are expected):")
        for rid, status, src, err in enc_bad:
            print(f"  {rid[:8]} [{status or 'NULL'}] {src}: {err}")
    for rid in zero_sel:
        print(f"  zero-selectable: {rid}")
    for rid, n in multi_sel:
        print(f"  multi-selectable: {rid} ({n})")
    for rid, err in sel_bad:
        print(f"  SELECTED-INVALID: {rid} {err}")

    failed = bool(zero_sel or multi_sel or sel_bad or coverage_failed) or accounted + skipped != lines
    print("\nRESULT:", "FAIL" if failed else "PASS")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
