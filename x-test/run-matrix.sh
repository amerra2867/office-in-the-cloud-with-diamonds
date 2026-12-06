#!/bin/bash
# run-matrix.sh — sequential live login matrix for @hexenc3e916.
# Appends one JSON line per case to results.jsonl; prints a compact table at the end.
cd /home/isomux/x-test || exit 1
: >> results.jsonl

case_run() { # tag profile extra-args...
  local tag="$1"; local prof="$2"; shift 2
  echo "--- $tag" >&2
  node login-test.js --profile "$prof" --tag "$tag" --shot "/tmp/x-${tag}.png" "$@" 2>/dev/null | tee -a results.jsonl
}

case_run r1-fresh-direct      /tmp/xp-r1 --fresh
case_run r2-fresh-direct      /tmp/xp-r2 --fresh
case_run r3-fresh-direct      /tmp/xp-r3 --fresh
case_run reuse-r1-direct      /tmp/xp-r1
case_run reuse-r1-direct-2    /tmp/xp-r1
case_run r4-fresh-usproxy     /tmp/xp-r4 --fresh --proxy http://127.0.0.1:8899
case_run reuse-r1-usproxy     /tmp/xp-r1 --proxy http://127.0.0.1:8899
case_run r5-wrong-totp        /tmp/xp-r5 --fresh --wrong-totp
case_run r5-wrong-then-fix    /tmp/xp-r5
echo "=== summary ==="
python3 - <<'EOF'
import json
for l in open('/home/isomux/x-test/results.jsonl'):
    l=l.strip()
    if not l: continue
    try: d=json.loads(l)
    except: continue
    print(f"{(d['tag']):22} ok={str(d['ok']):5} stage={d['stage']:9} {d['ms']/1000:5.1f}s  {d['reason'][:90]}")
EOF
