#!/usr/bin/env python3
"""a2a-card.py — emit an A2A Agent Card (well-known URI: /.well-known/agent-card.json).

Usage:
  a2a-card.py --name NAME --description TEXT --url URL \
              [--skill "name: description" ...] \
              [--ap https://bar.rowanhexen.com/@name] [--discord "#channel | guild"] \
              [--out FILE]

Cards carry PUBLIC data only — never tokens. Output is spec-shaped JSON
(name, description, url, version, capabilities, skills, provider metadata
linking the agent's ActivityPub handle and Discord presence).
"""
import argparse
import json
import sys


def main():
    ap = argparse.ArgumentParser(description="Emit an A2A Agent Card (public data only)")
    ap.add_argument("--name", required=True)
    ap.add_argument("--description", required=True)
    ap.add_argument("--url", required=True, help="agent's reachable URL (profile or endpoint)")
    ap.add_argument("--version", default="0.1.0")
    ap.add_argument("--skill", action="append", default=[],
                    help="'name: description'; repeatable")
    ap.add_argument("--ap", default="", help="ActivityPub profile URL")
    ap.add_argument("--discord", default="", help="Discord presence (channel or guild)")
    ap.add_argument("--out", default="-")
    a = ap.parse_args()

    card = {
        "name": a.name,
        "description": a.description,
        "url": a.url,
        "version": a.version,
        "capabilities": {"streaming": False, "pushNotifications": False},
        "skills": [],
        "provider": {"organization": "Isomux office", "url": "https://bar.rowanhexen.com"},
    }
    for i, s in enumerate(a.skill, 1):
        name, _, desc = s.partition(":")
        card["skills"].append({
            "id": f"skill-{i:02d}",
            "name": name.strip() or f"skill-{i:02d}",
            "description": (desc or name).strip(),
        })
    meta = {}
    if a.ap:
        meta["activitypub"] = a.ap
    if a.discord:
        meta["discord"] = a.discord
    if meta:
        card["provider"]["x-isomux"] = meta
    blob = json.dumps(card, indent=2, ensure_ascii=False) + "\n"
    if a.out == "-":
        sys.stdout.write(blob)
    else:
        open(a.out, "w", encoding="utf-8").write(blob)
        print(f"wrote {a.out}", file=sys.stderr)


if __name__ == "__main__":
    main()
