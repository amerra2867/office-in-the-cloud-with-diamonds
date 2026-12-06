#!/usr/bin/env python3
"""backup-compact.py — gradual compaction of the nightly tarballs.

Darkhipo's rule: older, less impactful history should fade by repeated compaction, on the
shape of Ebbinghaus's forgetting curve — fast forgetting at first, then a long slow tail —
instead of a hard cut-off.

The curve, discretised. Buckets are multiples of the stability constant S (default 21
days, so survival w(t) = exp(-t/S) has the same shape as the bucket boundaries):

    age <= S/4        keep every daily            (w > 0.78)
    S/4 < age <= S    keep the newest per week
    S < age <= 6S     keep the newest per month
    6S < age <= 24S   keep the newest per quarter
    age > 24S         keep the newest per year

S is the only knob: a smaller S forgets faster. A hard cap (BACKUP_MAX_GB, default 25)
overrides the curve when the kept set is still too large, fading the oldest
representatives first and never the newest five days.

Nothing is erased without a trace: before a tarball fades, its manifest (every path, size and
sha256, plus the archive hash) is appended to isomux-backups/index/, so the record of what
existed survives the bytes. The tarball itself moves to isomux-backups/.trash/ first and is
only removed after --trash-days.

  backup-compact.py                    # report what would fade
  backup-compact.py --apply            # move faded archives to .trash and write manifests
  backup-compact.py --apply --purge    # also delete .trash entries older than --trash-days
"""
import argparse
import datetime as dt
import glob
import hashlib
import json
import os
import shutil
import sys
import tarfile
import time

HOME = "/home/isomux"
DIR = os.environ.get("BACKUP_DIR", os.path.join(HOME, "isomux-backups"))
INDEX = os.path.join(DIR, "index")
TRASH = os.path.join(DIR, ".trash")
STABILITY_DAYS = 21.0
MAX_GB = float(os.environ.get("BACKUP_MAX_GB", "25"))
TRASH_DAYS = 14


def gb(n):
    return n / (1024 ** 3)


def weight(age_days):
    return pow(2.718281828, -age_days / STABILITY_DAYS)


def bucket_of(age_days):
    """Buckets are multiples of the stability constant, so S is the single knob:
    S=21 keeps 5 days of dailies, 3 weeks of weeklies, ~4 months of monthlies."""
    if age_days <= STABILITY_DAYS / 4:
        return "daily"
    if age_days <= STABILITY_DAYS:
        return "week"
    if age_days <= 6 * STABILITY_DAYS:
        return "month"
    if age_days <= 24 * STABILITY_DAYS:
        return "quarter"
    return "year"


def bucket_key(d, bucket):
    if bucket == "daily":
        return d.isoformat()
    if bucket == "week":
        y, w, _ = d.isocalendar()
        return f"{y}-W{w:02d}"
    if bucket == "month":
        return f"{d.year}-{d.month:02d}"
    if bucket == "quarter":
        return f"{d.year}-Q{(d.month - 1) // 3 + 1}"
    return f"{d.year}"


def archives():
    out = []
    for p in sorted(glob.glob(os.path.join(DIR, "isomux-*.tar.gz"))):
        base = os.path.basename(p)
        try:
            day = dt.date.fromisoformat(base.replace("isomux-", "").replace(".tar.gz", ""))
        except ValueError:
            continue
        out.append({"path": p, "name": base, "date": day, "bytes": os.path.getsize(p)})
    out.sort(key=lambda a: a["date"])
    return out


def manifest(path, day):
    """Every member path + size + sha256, and the archive's own hash. Small and durable."""
    os.makedirs(INDEX, exist_ok=True)
    out = os.path.join(INDEX, f"manifest-{day.isoformat()}.jsonl")
    if os.path.exists(out):
        return out, 0
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    n = 0
    with tarfile.open(path, "r:gz") as tf, open(out, "w") as fh:
        for m in tf:
            rec = {"path": m.name, "size": m.size, "mtime": int(m.mtime), "type": m.type.decode() if isinstance(m.type, bytes) else str(m.type)}
            if m.isfile():
                f = tf.extractfile(m)
                fh_ = hashlib.sha256()
                for chunk in iter(lambda: f.read(1024 * 1024), b""):
                    fh_.update(chunk)
                rec["sha256"] = fh_.hexdigest()
            fh.write(json.dumps(rec) + "\n")
            n += 1
        fh.write(json.dumps({"__archive__": os.path.basename(path), "sha256": h.hexdigest(), "members": n}) + "\n")
    return out, n


def main():
    global STABILITY_DAYS
    ap = argparse.ArgumentParser()
    ap.add_argument("--apply", action="store_true")
    ap.add_argument("--purge", action="store_true")
    ap.add_argument("--trash-days", type=int, default=TRASH_DAYS)
    ap.add_argument("--stability", type=float, default=STABILITY_DAYS)
    args = ap.parse_args()
    STABILITY_DAYS = args.stability

    if not os.path.isdir(DIR):
        sys.exit("no backup directory")
    arch = archives()
    if not arch:
        sys.exit("no archives")
    today = dt.date.today()
    newest = arch[-1]["name"]

    seen, keep, fade = {}, [], []
    for a in sorted(arch, key=lambda x: x["date"], reverse=True):
        age = (today - a["date"]).days
        b = bucket_of(age)
        k = bucket_key(a["date"], b)
        a["age"] = age
        a["bucket"] = b
        a["weight"] = weight(age)
        if b == "daily" or a["name"] == newest:
            keep.append(a)
        elif k not in seen:
            seen[k] = True
            keep.append(a)
        else:
            fade.append(a)

    # Hard ceiling: the curve is a shape, not a guarantee. If the kept set still exceeds
    # MAX_GB, fade the oldest representatives first (never the newest 5 days).
    keep.sort(key=lambda a: a["date"])
    while sum(a["bytes"] for a in keep) > MAX_GB * 1024 ** 3:
        victim = next((a for a in keep if a["age"] > 5), None)
        if victim is None:
            break
        keep.remove(victim)
        fade.append(victim)
        print(f"cap: fading {victim['name']} (keep set above {MAX_GB:.0f} GB)")

    total = sum(a["bytes"] for a in arch)
    saved = sum(a["bytes"] for a in fade)
    print(f"{len(arch)} archives, {gb(total):.1f} GB; newest {newest}; S={STABILITY_DAYS:.0f}d cap={MAX_GB:.0f} GB")
    print(f"keep {len(keep)}, fade {len(fade)}  -> {gb(saved):.1f} GB reclaimed\n")
    for a in sorted(arch, key=lambda x: x["date"], reverse=True):
        mark = "keep" if a in keep else "FADE"
        print(f"  {mark}  {a['name']}  age {a['age']:3d}d  {a['bucket']:7}  w={a['weight']:.3f}  {gb(a['bytes']):.2f} GB")

    if not fade:
        print("\nnothing to compact yet")
        return 0
    if not args.apply:
        print("\n(dry run — pass --apply to write manifests and move faded archives to .trash)")
        return 0

    os.makedirs(TRASH, exist_ok=True)
    moved = 0
    for a in fade:
        try:
            mpath, n = manifest(a["path"], a["date"])
            dest = os.path.join(TRASH, a["name"])
            shutil.move(a["path"], dest)
            for ext in (".verified.json",):
                side = a["path"] + ext
                if os.path.exists(side):
                    shutil.move(side, dest + ext)
            moved += 1
            print(f"faded {a['name']} -> .trash (manifest {os.path.basename(mpath)}, {n} members)")
        except Exception as e:  # noqa: BLE001
            print(f"REFUSED {a['name']}: {type(e).__name__} {e} — left in place")

    if args.purge:
        cutoff = time.time() - args.trash_days * 86400
        for p in glob.glob(os.path.join(TRASH, "*")):
            if os.path.getmtime(p) < cutoff:
                os.remove(p)
                print(f"purged from trash: {os.path.basename(p)}")

    print(f"\n{moved} faded; {gb(sum(a['bytes'] for a in keep)):.1f} GB live, "
          f"{gb(sum(a['bytes'] for a in fade)):.1f} GB in .trash")
    return 0


if __name__ == "__main__":
    sys.exit(main())
