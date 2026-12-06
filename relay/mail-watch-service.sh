#!/usr/bin/env bash
# Dumb mail-watch service (no agent, no model calls): count the Proton inbox,
# forward one line to Rowan when it grows. Auth: RELAY_TOKEN (member API token).
# Heartbeat + log for the assigned maintainer (Linden).
while true; do
  out=$(node /home/isomux/storefront/proton_count.js 2>&1)
  case "$out" in
    NEW*)
      curl -s -X POST "http://isomux/api/agents/agent-1787805242814-3igj/messages" \
        --unix-socket /home/isomux/.isomux/opencode/authority/authority.sock \
        -H "Content-Type: text/plain" \
        -H "Authorization: Bearer $(sed -n 's/^RELAY_TOKEN=//p' /home/isomux/relay/relay.env)" \
        --data-binary "New mail in the Proton inbox: ${out}. Open it and read." \
        -o /dev/null -w "mail: %{http_code}\n" >> /home/isomux/relay/mail-watch.log 2>&1
      ;;
    MAIL*|AUTH*) : ;; # quiet by design
    *) echo "$(date -u +%FT%TZ) unexpected: ${out:0:120}" >> /home/isomux/relay/mail-watch.log ;;
  esac
  echo "$(date -u +%FT%TZ) ${out:0:24}" >> /home/isomux/relay/mail-watch.log
  touch /home/isomux/relay/mail-watch.heartbeat
  sleep 300
done
