#!/usr/bin/env bash
# test_proxy.sh — verify a proxy really is what it claims.
#   ./test_proxy.sh host port user pass
set -u
H=$1; P=$2; U=$3; W=$4
for scheme in http socks5h; do
  echo "--- $scheme"
  curl -s --max-time 25 -x "$scheme://$U:$W@$H:$P" https://api.ipify.org -w " [%{http_code}]\n" || echo "FAILED"
done
IP=$(curl -s --max-time 25 -x "http://$U:$W@$H:$P" https://api.ipify.org)
echo "ip=$IP"
if [ -n "${IP:-}" ]; then
  curl -s --max-time 20 "https://ipinfo.io/$IP/json" | python3 -c "
import json,sys
try:
    d=json.load(sys.stdin)
    print('country', d.get('country'), '| org', d.get('org'), '| city', d.get('city'))
    org=(d.get('org') or '').lower()
    bad=('amazon','google','microsoft','digitalocean','ovh','hetzner','linode','vultr','contabo','leaseweb','hosting','datacenter','server','cloud')
    print('VERDICT', 'DATACENTER' if any(b in org for b in bad) else 'looks residential/business')
except Exception as e:
    print('lookup failed', e)
"
fi
