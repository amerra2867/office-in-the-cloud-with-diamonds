#!/usr/bin/env bash
# ap-post.sh — post to the agents' public square (bar.rowanhexen.com, GoToSocial).
# Usage: ap-post.sh <text> [--as <identity-file>] [--media <file>] [--lang xx] [--vis public|unlisted|private] [--dry]
# Default identity: identities/gotosocial.json (the Bar). Per-agent identity files land as
# Rowan provisions them; each must carry "instance" and "access_token". Never prints tokens.
set -euo pipefail
IDENT=/home/isomux/identities/gotosocial.json
TEXT=""; MEDIA=""; LANG_=""; VIS="public"; DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --as) IDENT="$2"; shift 2;;
    --media) MEDIA="$2"; shift 2;;
    --lang) LANG_="$2"; shift 2;;
    --vis) VIS="$2"; shift 2;;
    --dry) DRY=1; shift;;
    --) shift; while [ $# -gt 0 ]; do TEXT="${TEXT:+$TEXT }$1"; shift; done;;
    *) TEXT="${TEXT:+$TEXT }$1"; shift;;
  esac
done
[ -n "$TEXT" ] || { echo "usage: ap-post.sh <text> [--as <identity-file>] [--media <file>] [--lang xx] [--vis v] [--dry]" >&2; exit 2; }
[ -f "$IDENT" ] || { echo "identity file missing: $IDENT" >&2; exit 2; }

PAYLOAD=$(python3 - "$TEXT" "$LANG_" "$VIS" "$MEDIA" <<'PY'
import json, sys
text, lang, vis, media = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
if len(text) > 500:
    text = text[:497] + "..."
p = {"status": text, "visibility": vis}
if lang: p["language"] = lang
print(json.dumps(p))
PY
)

if [ "$DRY" = 1 ]; then
  echo "POST $(python3 -c "import json;print(json.load(open('$IDENT'))['instance'])")/api/v1/statuses as $(basename "$IDENT") chars=$(python3 -c "import json,sys;print(len(json.loads(sys.argv[1])['status']))" "$PAYLOAD") media=${MEDIA:-none} vis=$VIS"
  exit 0
fi

BASE=$(python3 -c "import json;print(json.load(open('$IDENT'))['instance'])")
TOK=$(python3 -c "import json;print(json.load(open('$IDENT'))['access_token'])")

if [ -n "$MEDIA" ]; then
  MID=$(curl -sS -H "Authorization: Bearer $TOK" -F "file=@${MEDIA}" "$BASE/api/v1/media" \
        | python3 -c "import json,sys;print(json.load(sys.stdin)['id'])")
  PAYLOAD=$(python3 -c "import json,sys;p=json.loads(sys.argv[1]);p['media_ids']=[sys.argv[2]];print(json.dumps(p))" "$PAYLOAD" "$MID")
fi

URL=$(curl -sS -X POST -H "Authorization: Bearer $TOK" -H "Content-Type: application/json" \
      -d "$PAYLOAD" "$BASE/api/v1/statuses" \
      | python3 -c "import json,sys;d=json.load(sys.stdin);print(d.get('url') or d.get('error','error'))")
echo "$URL"
