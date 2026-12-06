#!/bin/bash
# Consolidated office health check — replaces relationship(30m)/health(45m)/life-coach(60m) crons.
# ONE daily opencode cron; reads server state files directly (no bearer needed).
# Output: /home/isomux/health-consolidated-report.md
set -euo pipefail
REPORT=/home/isomux/health-consolidated-report.md
NOW=$(date -u +%Y-%m-%dT%H:%M:%SZ)
REPORT_NOW="$NOW" python3 - > "$REPORT" <<'EOF'
import json, os, time, glob
now = time.time()
rooms = json.load(open("/home/isomux/.isomux/agents.json"))
print(f"# Office Health Report — {os.environ['REPORT_NOW']}\n")
print("| Agent | Room | Idle | Pending | In-Flight | Action |")
print("|-------|------|------|---------|-----------|--------|")
flags = 0
for room in rooms:
    for a in room.get("agents", []):
        name, rname, aid = a.get("name","?"), room.get("name","?"), a.get("id","")
        logdir = f"/home/isomux/.isomux/logs/{aid}"
        idle = "-"
        if os.path.isdir(logdir):
            mt = max((os.path.getmtime(f) for f in glob.glob(logdir+"/*.jsonl")), default=0)
            if mt: idle = f"{(now-mt)/3600:.1f}h"
        pend, infl = a.get("pendingPrompt"), a.get("inFlightTurn")
        action = ""
        if pend and idle != "-" and float(idle.rstrip("h")) > 2:
            action = "FLAG: pending stuck >2h"; flags += 1
        print(f"| {name} | {rname} | {idle} | {'yes' if pend else 'no'} | {'yes' if infl else 'no'} | {action} |")
print(f"\nFlags: {flags}")
EOF
echo "Runtime: $(date -u +%Y-%m-%dT%H:%M:%SZ) — wrote $REPORT"
sed -n '3,8p;22,26p' "$REPORT"
