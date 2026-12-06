#!/bin/sh
# isomux-browser.sh — keep a headful Chrome with the Isomux extension alive on the virtual display.
# Chrome for Testing is required: stable Chrome 152 ignores --load-extension entirely.
# Pair once in the extension popup (office URL + a code from Integrations -> Browser Use; the
# code lives 5 minutes), then this profile stays paired.
PROFILE=/home/isomux/.isomux-ext-profile2
EXT=/opt/isomux/browser-extension/dist
CHROME=/home/isomux/.cft/chrome-linux64/chrome
LOG=/home/isomux/.isomux-browser.log

pkill -f "user-data-dir=$PROFILE" 2>/dev/null
sleep 1
DISPLAY=:99 setsid "$CHROME" \
  --user-data-dir="$PROFILE" \
  --no-sandbox \
  --no-first-run --no-default-browser-check \
  --disable-features=DisableLoadExtensionCommandLineSwitch \
  --disable-extensions-except="$EXT" \
  --load-extension="$EXT" \
  --remote-debugging-port=9334 \
  --window-size=1200,900 \
  about:blank >>"$LOG" 2>&1 &
sleep 4
printf '%s\n' "started; extension id $EXT id: $(python3 - <<'PY'
import json,glob
for p in glob.glob('/home/isomux/.isomux-ext-profile2/Default/Preferences'):
    try:
        d=json.load(open(p))
        for k in d.get('extensions',{}).get('settings',{}):
            print(k, end=' ')
    except Exception: pass
PY
)"
