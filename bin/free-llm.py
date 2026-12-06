#!/usr/bin/env python3
"""free-llm.py — one call into a free model, for when the paid/free quota is spent.

  free-llm.py "prompt"                       # default provider: pollinations
  free-llm.py --model openai "prompt"        # any model id the provider knows
  free-llm.py --provider openrouter --model nvidia/nemotron-3.5-lightning:free "prompt"
  free-llm.py --json "prompt"                # whole response, not just the text

Verified 2026-12-04: pollinations answers in ~2.8 s with no key, OpenAI-compatible.
OpenRouter is wired but needs a key in identities/openrouter.json ("api_key"); until then
it reports itself unusable instead of failing silently.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

PROVIDERS = {
    "pollinations": {
        "url": "https://text.pollinations.ai/openai",
        "default_model": "openai",
        "key": "/home/isomux/identities/pollinations.json",
    },
    "openrouter": {
        "url": "https://openrouter.ai/api/v1/chat/completions",
        "default_model": "nvidia/nemotron-3.5-lightning:free",
        "key": "/home/isomux/identities/openrouter.json",
        # free models reason first; under ~2000 the content comes back null
        "max_tokens": 2000,
    },
    "groq": {
        "url": "https://api.groq.com/openai/v1/chat/completions",
        "default_model": "qwen/qwen3.8-27b",
        "key": "/home/isomux/identities/groq.json",
        "max_tokens": 2000,
    },
}


def api_key(spec):
    if not spec["key"]:
        return None
    try:
        with open(spec["key"]) as f:
            return json.load(f).get("api_key")
    except Exception:
        return None


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("prompt")
    ap.add_argument("--provider", default="pollinations", choices=sorted(PROVIDERS))
    ap.add_argument("--model", default=None)
    ap.add_argument("--max-tokens", type=int, default=None)
    ap.add_argument("--json", action="store_true", help="print the whole response")
    args = ap.parse_args()

    spec = PROVIDERS[args.provider]
    key = api_key(spec)
    if spec["key"] and not key:
        sys.exit(f"{args.provider}: no api_key in {spec['key']} yet — not wired")

    body = json.dumps({
        "model": args.model or spec["default_model"],
        "messages": [{"role": "user", "content": args.prompt}],
        "max_tokens": args.max_tokens or spec.get("max_tokens", 512),
    }).encode()
    headers = {
        "Content-Type": "application/json",
        # Cloudflare (Groq) answers error 1010 to Python-urllib's default UA; curl's UA passes.
        "User-Agent": "curl/8.5.0",
    }
    if key:
        headers["Authorization"] = f"Bearer {key}"
    req = urllib.request.Request(spec["url"], data=body, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            data = json.load(r)
    except urllib.error.HTTPError as e:
        sys.exit(f"{args.provider}: HTTP {e.code} {e.read().decode()[:200]}")
    except Exception as e:  # noqa: BLE001
        sys.exit(f"{args.provider}: {type(e).__name__} {e}")

    if args.json:
        print(json.dumps(data, indent=1))
        return 0
    try:
        print(data["choices"][0]["message"]["content"])
    except Exception:
        print(json.dumps(data)[:400])
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
