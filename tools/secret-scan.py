#!/usr/bin/env python3
"""secret-scan.py — fail the build if a credential pattern appears in the tree.

The repo's invariant: no credentials in the tree (identity files live outside,
0600; tokens are read from env at runtime). CI runs this on every push.
Exit 0 = clean, exit 1 = hit (print file, pattern, redacted context).
"""
import os
import re
import sys

PATTERNS = {
    "discord_webhook_url": re.compile(r"discord(?:app)?\.com/api/webhooks/\d+/[A-Za-z0-9_\-]{16,}"),
    "bearer": re.compile(r"[Bb]earer [A-Za-z0-9_\-\.]{25,}"),
    "github_pat": re.compile(r"gh[pousr]_[A-Za-z0-9]{20,}"),
    "openai_style": re.compile(r"sk-[A-Za-z0-9_\-]{20,}"),
    "jwt": re.compile(r"eyJ[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{10,}"),
    "slack": re.compile(r"xox[baprs]-[A-Za-z0-9\-]{10,}"),
    "aws_key": re.compile(r"AKIA[0-9A-Z]{16}"),
    "assigned_literal": re.compile(
        r"(?:password|passwd|secret|api[_-]?key|TOKEN)\s*[=:]\s*['\"][A-Za-z0-9_\-]{12,}['\"]", re.I),
    "pat_prefix": re.compile(r"\bpat_[A-Za-z0-9_\-]{20,}"),
    "mail_pass": re.compile(r"mail_pass\s*[=:]\s*['\"][^'\"]{4,}['\"]"),
    "private_key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
}

TEXT_EXT = (".py", ".js", ".mjs", ".cjs", ".sh", ".md", ".json", ".txt", ".yml", ".yaml", ".toml")

hits = []
for root, dirs, files in os.walk("."):
    dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "__pycache__")]
    for name in files:
        if not name.endswith(TEXT_EXT):
            continue
        path = os.path.join(root, name)
        try:
            text = open(path, encoding="utf-8", errors="replace").read()
        except OSError:
            continue
        for label, pat in PATTERNS.items():
            for m in pat.finditer(text):
                ctx = text[max(0, m.start() - 40):m.end() + 20].replace("\n", " | ")
                ctx = re.sub(r"[A-Za-z0-9_\-]{16,}", lambda x: x.group(0)[:4] + "..", ctx)
                hits.append(f"{label:20s} {path}: ...{ctx[:110]}...")

if hits:
    print(f"SECRET SCAN: {len(hits)} hit(s) — remove them, fix the source, rotate what leaked:")
    for h in hits[:40]:
        print(" ", h)
    sys.exit(1)
print(f"SECRET SCAN: clean ({sum(1 for r, d, f in os.walk('.') if True)} paths walked)")
sys.exit(0)
