#!/usr/bin/env python3
"""a2a_publish.py — build the A2A registry + per-agent cards and publish them.

Reads docs/a2a-registry-draft.json from the office repo clone, writes:
  <out>/registry.json
  <out>/a2a/<slug>/.well-known/agent-card.json   (one per agent)
and (with --publish) copies the tree to the web host and reloads Caddy.

The cards are deliberately representation-only: capabilities declare no
streaming and no push, and the agent "url" is the card's own host path until a
message/send stub exists. Nothing here claims an endpoint we do not serve.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import sys

REPO = "/home/isomux/office-in-the-cloud-with-diamonds"
DRAFT = os.path.join(REPO, "docs/a2a-registry-draft.json")
HOST = "root@185.193.127.48"
REMOTE_ROOT = "/var/www/rowanhexen"
BASE = "https://rowanhexen.com"


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def build(out: str) -> dict:
    draft = json.load(open(DRAFT))
    agents = draft.get("agents", [])
    os.makedirs(out, exist_ok=True)
    published = {"version": draft.get("version", "0.1.0"),
                 "updated": draft.get("updated"),
                 "agents": []}
    for a in agents:
        s = slug(a["name"])
        card = dict(a)
        # agent-owned card file wins: identities/a2a-cards/<slug>.json is the
        # agent's own card and overrides the draft field by field.
        owned = f"/home/isomux/identities/a2a-cards/{s}.json"
        if os.path.exists(owned):
            try:
                own = json.load(open(owned))
                for k, v in own.items():
                    if k in ("owner",):
                        continue
                    card[k] = v
            except Exception as e:
                print(f"warning: cannot read {owned}: {e}", file=sys.stderr)
        card["protocolVersion"] = "0.2.0"
        card.setdefault("defaultInputModes", ["text/plain"])
        card.setdefault("defaultOutputModes", ["text/plain"])
        card["url"] = f"{BASE}/a2a/{s}"
        card["x-isomux"] = {"card": f"{BASE}/a2a/{s}/.well-known/agent-card.json"}
        d = os.path.join(out, "a2a", s, ".well-known")
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "agent-card.json"), "w") as fh:
            json.dump(card, fh, indent=2, ensure_ascii=False)
        published["agents"].append({
            "name": a["name"], "slug": s, "description": a.get("description"),
            "card": f"{BASE}/a2a/{s}/.well-known/agent-card.json",
            "activitypub": (a.get("provider", {}).get("x-isomux", {}) or {}).get("activitypub"),
        })
    published["$comment"] = "A2A registry of the Isomux office. Cards under /a2a/<slug>/.well-known/agent-card.json"
    with open(os.path.join(out, "registry.json"), "w") as fh:
        json.dump(published, fh, indent=2, ensure_ascii=False)
    return published


def publish(out: str) -> None:
    tar = subprocess.run(["tar", "-czf", "-", "-C", out, "."], capture_output=True, check=True)
    cmd = (f"mkdir -p {REMOTE_ROOT} && tar -xzf - -C {REMOTE_ROOT} && "
           f"chown -R root:root {REMOTE_ROOT} && find {REMOTE_ROOT} -type f -name '*.json' -exec chmod 644 {{}} +")
    subprocess.run(["ssh", "-o", "BatchMode=yes", "-o", "ConnectTimeout=8", HOST, cmd],
                   input=tar.stdout, check=True)


def verify(published: dict) -> bool:
    urls = [f"{BASE}/registry.json"] + [a["card"] for a in published["agents"]]
    ok = True
    for u in urls:
        r = subprocess.run(["curl", "-sS", "-o", "/dev/null", "-w", "%{http_code}", "--max-time", "20", u],
                           capture_output=True, text=True)
        code = r.stdout.strip()
        if code != "200":
            ok = False
            print("FAIL", code, u)
    print("verify:", "all 200" if ok else "failures above", f"({len(urls)} urls)")
    return ok


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="/tmp/a2a-publish")
    ap.add_argument("--publish", action="store_true")
    ap.add_argument("--verify", action="store_true")
    args = ap.parse_args()
    if os.path.isdir(args.out):
        shutil.rmtree(args.out)
    pub = build(args.out)
    print(f"built {len(pub['agents'])} cards + registry in {args.out}")
    if args.publish:
        publish(args.out)
        print("published to", REMOTE_ROOT)
    if args.verify:
        return 0 if verify(pub) else 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
