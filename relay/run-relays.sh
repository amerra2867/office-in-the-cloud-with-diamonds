#!/usr/bin/env bash
# Supervisor for the dumb relay services. Exits if the token file is missing so
# systemd's restart policy backs off; Linden owns this unit.
set -u
if [ ! -s /home/isomux/relay/relay.env ]; then
  echo "$(date -u +%FT%TZ) relay.env missing - idle (waiting for the member to save the token)"
  exit 0
fi
mkdir -p /home/isomux/relay
python3 /home/isomux/relay/tg-relay-service.py >> /home/isomux/relay/tg-relay.log 2>&1 &
TG=$!
bash /home/isomux/relay/mail-watch-service.sh >> /home/isomux/relay/mail-sup.log 2>&1 &
MAIL=$!
echo "$(date -u +%FT%TZ) relays up (tg=$TG mail=$MAIL)"
wait -n $TG $MAIL
echo "$(date -u +%FT%TZ) a relay child exited - supervisor out (systemd restarts)"
exit 1
