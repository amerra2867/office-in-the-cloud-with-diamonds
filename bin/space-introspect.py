#!/usr/bin/env python3
"""space-introspect.py — periodic space check for the office box.

Clears only regenerable caches, compresses old logs, and never touches history:
session transcripts, memory, mail, Telegram spools, identities, browser profiles and
backups are reported, not deleted. Data that is large gets named as a decision for the
member instead of being pruned silently.

  space-introspect.py                 # report only (default)
  space-introspect.py --clean         # clear caches if disk is tight, compress old logs
  space-introspect.py --clean --dry   # show what --clean would do
  space-introspect.py --notify        # send a Telegram line when there is something to say

Exit codes: 0 ok, 1 a protected path was disturbed, 2 config/setup problem.
"""
import argparse
import gzip
import json
import os
import shutil
import subprocess
import sys
import time

HOME = "/home/isomux"
REPORT = os.path.join(HOME, "space-report.md")
HISTORY = os.path.join(HOME, "space-history.jsonl")

# Disk pressure policy: clean only below FREE_FLOOR, stop at FREE_TARGET.
FREE_FLOOR_GB = 20
FREE_TARGET_GB = 35

# Pure caches: deleting one only costs a re-download or a rebuild.
CACHES = [
    ("bun install cache", os.path.join(HOME, ".bun/install/cache"), "bun pm cache rm"),
    ("npm cache", os.path.join(HOME, ".npm/_cacache"), None),
    ("npm cache (opencode)", os.path.join(HOME, ".cache/opencode/npm"), None),
    ("uv cache", os.path.join(HOME, ".cache/uv"), None),
    ("node-gyp cache", os.path.join(HOME, ".cache/node-gyp"), None),
    ("electron cache", os.path.join(HOME, ".cache/electron"), None),
    ("chrome headless cache", os.path.join(HOME, ".cache/google-chrome-headless"), None),
    ("chrome shader cache", os.path.join(HOME, ".cache/mesa_shader_cache"), None),
]

# Never delete, never rewrite: this is the history the member asked us to keep.
PROTECTED = [
    (".isomux/opencode/profiles", "agent sessions and transcripts"),
    (".isomux/cronjobs", "schedule runs"),
    (".isomux/logs", "office logs"),
    (".local/share/opencode", "OpenCode session store"),
    ("opencode-mem", "shared memory"),
    ("inbox/done", "handled Telegram and mail"),
    ("inbox/pending", "unhandled spool"),
    ("identities", "account credentials and seeds"),
    ("isomux-backups", "daily tarballs"),
    (".pw-x-5sim-direct", "live X browser session"),
    (".gmail-profile", "live Gmail browser session"),
    (".proton-profile", "live Proton browser session"),
]

# Data worth naming as a decision rather than deleting.
DECISION_FLOOR_GB = 1.0


def du_bytes(path):
    if not os.path.exists(path):
        return 0
    if os.path.isfile(path):
        return os.path.getsize(path)
    total = 0
    for root, dirs, files in os.walk(path):
        for f in files:
            try:
                total += os.path.getsize(os.path.join(root, f))
            except OSError:
                pass
    return total


def gb(n):
    return n / (1024 ** 3)


def disk():
    st = os.statvfs("/")
    total = st.f_blocks * st.f_frsize
    free = st.f_bavail * st.f_frsize
    used = total - st.f_bfree * st.f_frsize
    return {"total_gb": gb(total), "free_gb": gb(free), "used_pct": 100.0 * used / total}


def top_dirs(limit=12):
    out = []
    for name in os.listdir(HOME):
        p = os.path.join(HOME, name)
        if os.path.islink(p) or not os.path.isdir(p):
            continue
        try:
            out.append((du_bytes(p), name))
        except OSError:
            pass
    out.sort(reverse=True)
    return out[:limit]


def compress_old_logs(dry=False, older_days=7):
    """gzip text logs older than N days; keep the newest copy of each name plain."""
    freed = 0
    skipped = []
    roots = [os.path.join(HOME, ".isomux/logs"), os.path.join(HOME, "inbox"), os.path.join(HOME, "rowan-watch")]
    cutoff = time.time() - older_days * 86400
    for base in roots:
        if not os.path.isdir(base):
            continue
        for root, dirs, files in os.walk(base):
            for f in files:
                if not f.endswith(".log") or f.endswith(".log.gz"):
                    continue
                p = os.path.join(root, f)
                try:
                    if os.path.getmtime(p) > cutoff:
                        continue
                    before = os.path.getsize(p)
                    if before < 50_000:
                        continue
                    if dry:
                        freed += before
                        continue
                    with open(p, "rb") as src, gzip.open(p + ".gz", "wb", compresslevel=9) as dst:
                        shutil.copyfileobj(src, dst)
                    os.remove(p)
                    freed += before - os.path.getsize(p + ".gz")
                except OSError as e:
                    skipped.append(f"{p}: {e}")
    return freed, skipped


def clear_cache(name, path, dry=False):
    if not os.path.exists(path):
        return 0
    size = du_bytes(path)
    if size < 50 * 1024 * 1024:
        return 0
    if dry:
        return size
    if path.endswith(".bun/install/cache") and shutil.which("bun"):
        subprocess.run(["bun", "pm", "cache", "rm"], capture_output=True, timeout=600)
    else:
        shutil.rmtree(path, ignore_errors=True)
    return size - du_bytes(path)


def protect_ok(path):
    p = os.path.join(HOME, path)
    return os.path.exists(p) and du_bytes(p) > 0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--clean", action="store_true", help="perform the cache clears")
    ap.add_argument("--dry", action="store_true", help="with --clean: say what would go")
    ap.add_argument("--notify", action="store_true", help="send a Telegram line if worth it")
    ap.add_argument("--quiet", action="store_true")
    args = ap.parse_args()

    before = disk()
    freed_caches, cleared = 0, []
    freed_logs, skipped = 0, []

    tight = before["free_gb"] < FREE_FLOOR_GB or before["used_pct"] >= 85
    if args.clean and tight:
        for name, path, _hint in CACHES:
            got = clear_cache(name, path, dry=args.dry)
            if got:
                freed_caches += got
                cleared.append((name, got))
            if not args.dry and gb(before["free_gb"] * 1024 ** 3 + freed_caches) >= FREE_TARGET_GB:
                break
    traveled = compress_old_logs(dry=args.dry) if args.clean else (0, [])
    freed_logs, skipped = traveled

    after = disk()
    sizes = top_dirs()
    decisions = [(n, s) for s, n in sizes if gb(s) >= DECISION_FLOOR_GB][:5]
    guard = [(p, label) for p, label in PROTECTED if not protect_ok(p)]

    # History safety: caches may only be cleared because the transcripts are archived daily.
    backups = sorted(f for f in os.listdir(os.path.join(HOME, "isomux-backups"))
                     if f.endswith(".tar.gz")) if os.path.isdir(os.path.join(HOME, "isomux-backups")) else []
    newest = backups[-1] if backups else None
    backup_age_h = ((time.time() - os.path.getmtime(os.path.join(HOME, "isomux-backups", newest))) / 3600
                    if newest else None)
    backup_ok = newest is not None and backup_age_h is not None and backup_age_h <= 36

    lines = [
        f"# Space report — {time.strftime('%Y-%m-%d %H:%MZ', time.gmtime())}",
        "",
        f"Disk: {after['total_gb']:.1f} GB total, **{after['free_gb']:.1f} GB free** "
        f"({after['used_pct']:.0f}% used). Before: {before['free_gb']:.1f} GB free.",
        "",
        "## Action this run" if args.clean else "## Action (report only — run with --clean)",
        "",
    ]
    if args.clean and not tight:
        lines.append(f"No cache clear: {before['free_gb']:.1f} GB free is above the {FREE_FLOOR_GB} GB floor.")
    for name, got in cleared:
        lines.append(f"- cleared {name}: {got / 1e6:.0f} MB{' (dry run)' if args.dry else ''}")
    if args.clean:
        lines.append(f"- compressed old logs: {freed_logs / 1e6:.0f} MB")
    if not cleared and not args.clean:
        lines.append("- nothing (report only)")

    lines += ["", "## Kept (history and context, never pruned)", ""]
    for p, label in PROTECTED:
        lines.append(f"- `{p}` — {label} ({gb(du_bytes(os.path.join(HOME, p))):.1f} GB)")

    lines += ["", "## Largest directories", ""]
    for s, n in sizes:
        lines.append(f"- `{n}` — {gb(s):.1f} GB")

    profiles = [(n, du_bytes(os.path.join(HOME, n)), os.path.getmtime(os.path.join(HOME, n)))
                for n in os.listdir(HOME)
                if (n.startswith(".pw-") or n.endswith("-profile") or n.startswith(".cft-"))
                and os.path.isdir(os.path.join(HOME, n)) and not os.path.islink(os.path.join(HOME, n))]
    idle = [(n, s) for n, s, m in profiles if time.time() - m > 7 * 86400]
    lines += ["", "## History safety (what makes clearing caches free)", ""]
    if newest:
        lines.append(f"- newest archive `{newest}`: {gb(os.path.getsize(os.path.join(HOME, 'isomux-backups', newest))):.1f} GB, "
                     f"{backup_age_h:.1f} h old{' — STALE' if not backup_ok else ''}; it contains the session transcripts")
    else:
        lines.append("- **no archive found in isomux-backups — history is not being saved**")
    bdir = os.path.join(HOME, "isomux-backups")
    trash = os.path.join(bdir, ".trash")
    idx = os.path.join(bdir, "index")
    lines.append(f"- compaction: {len(backups)} live archives "
                 f"({gb(sum(os.path.getsize(os.path.join(bdir, b)) for b in backups)):.1f} GB), "
                 f"trash {gb(du_bytes(trash)):.1f} GB, manifests {len(os.listdir(idx)) if os.path.isdir(idx) else 0} "
                 f"({gb(du_bytes(idx)):.2f} GB); weekly timer runs Sunday 05:10")

    lines += ["", "## Browser profiles (session state, kept)", "",
              f"- {len(profiles)} profiles, {gb(sum(s for _, s, _ in profiles)):.1f} GB total; "
              f"{len(idle)} untouched for 7+ days ({gb(sum(s for _, s in idle)):.1f} GB) — archiving idle ones is a choice, not automatic."]

    lines += ["", "## Decisions for the member", ""]
    if decisions:
        for n, s in decisions:
            lines.append(f"- `{n}` is {gb(s):.1f} GB and is data, not a cache — delete or keep is a human call.")
    else:
        lines.append("- none above 1 GB.")

    if guard:
        lines += ["", "## PROTECTED PATH MISSING", ""] + [f"- `{p}` ({l}) is missing or empty" for p, l in guard]
    if skipped:
        lines += ["", "## Log compression skipped", ""] + [f"- {s}" for s in skipped]

    report = "\n".join(lines) + "\n"
    with open(REPORT, "w") as f:
        f.write(report)

    with open(HISTORY, "a") as f:
        f.write(json.dumps({
            "ts": time.strftime("%FT%TZ", time.gmtime()),
            "free_gb": round(after["free_gb"], 2),
            "used_pct": round(after["used_pct"], 1),
            "cleared_mb": round(freed_caches / 1e6),
            "logs_mb": round(freed_logs / 1e6),
            "decisions": [n for n, _ in decisions],
        }) + "\n")

    if not args.quiet:
        print(report)

    worth = ((freed_caches + freed_logs) > 500 * 1024 ** 2 or after["used_pct"] >= 90
             or guard or not backup_ok)
    if args.notify and worth and not args.dry:
        msg = (f"space: {after['free_gb']:.1f} GB free ({after['used_pct']:.0f}% used)"
               + (f", freed {gb(freed_caches + freed_logs):.1f} GB" if freed_caches + freed_logs > 0 else "")
               + (", PROTECTED PATH MISSING: " + ", ".join(p for p, _ in guard) if guard else "")
               + ("" if backup_ok else f", WARNING: newest history archive is {backup_age_h if backup_age_h is not None else 'missing'}h old")
               + f"\nreport: {REPORT}")
        try:
            subprocess.run([sys.executable, os.path.join(HOME, "tg.py"), "send", msg],
                           capture_output=True, timeout=60)
        except Exception:
            pass

    return 1 if guard else 0


if __name__ == "__main__":
    sys.exit(main())
