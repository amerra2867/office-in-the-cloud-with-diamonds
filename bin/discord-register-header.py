#!/usr/bin/env python3
"""Discord register via the documented header flow.

Discord's own docs (docs.discord.foundation/topics/captcha-handling) say the
captcha solution goes in X-Captcha-Key (body captcha_key is deprecated), plus
X-Captcha-Session-Id and X-Captcha-Rqtoken when the challenge carries them.
Earlier office attempts put the token in the JSON body, which is the documented
legacy path. This tests the current one.
"""
import json
import subprocess
import sys
import urllib.error
import urllib.request

NM = json.load(open('/home/isomux/identities/nodemaven.json'))
D = json.load(open('/home/isomux/identities/discord-draft.json'))
UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36")
PROXY = "http://127.0.0.1:8899"


def open_url(proxy_auth=True):
    if not proxy_auth:
        return urllib.request.build_opener()
    p = urllib.request.ProxyHandler({'http': PROXY, 'https': PROXY})
    return urllib.request.build_opener(p)


def call(opener, path, body, headers=None):
    h = {
        'User-Agent': UA,
        'Content-Type': 'application/json',
        'Accept': '*/*',
        'Accept-Language': 'en-US,en;q=0.9',
        'Origin': 'https://discord.com',
        'Referer': 'https://discord.com/register',
    }
    if headers:
        h.update(headers)
    req = urllib.request.Request('https://discord.com' + path,
                                 data=json.dumps(body).encode(), headers=h)
    try:
        r = opener.open(req, timeout=45)
        return r.status, r.read().decode('utf-8', 'replace')
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode('utf-8', 'replace')


def main():
    import os
    if os.environ.get('NOPROXY'):
        op = open_url(False)
    else:
        op = open_url(True)
    body = {
        'email': D['email'],
        'username': D['username'],
        'password': D['password'],
        'date_of_birth': '1990-05-31',
        'consent': True,
        'gift_code_sku_id': None,
        'captcha_service': 'hcaptcha',
    }
    st, txt = call(op, '/api/v9/auth/register', body)
    print('STEP1 %s %s' % (st, txt[:600]), file=sys.stderr)
    try:
        ch = json.loads(txt)
    except ValueError:
        sys.exit('not json')
    sitekey = ch.get('captcha_sitekey')
    rqdata = ch.get('captcha_rqdata')
    rqtoken = ch.get('captcha_rqtoken')
    session = ch.get('captcha_session_id')
    if not sitekey:
        print('NO CAPTCHA CHALLENGE', file=sys.stderr)
        print(txt)
        return
    if os.environ.get('SKIP_SOLVE'):
        print('sitekey=%s rqdata=%s session=%s' % (sitekey, rqdata, session))
        return
    cmd = ['python3', '/home/isomux/bin/solve-hcaptcha.py', 'hcaptcha', sitekey,
           'https://discord.com/register', '--ua', UA, '--invisible']
    if rqdata:
        cmd += ['--rqdata', rqdata]
    px = os.environ.get('SOLVE_PROXY')
    if px:
        cmd += ['--proxy', px]
    print('solving...', file=sys.stderr)
    p = subprocess.run(cmd, capture_output=True, text=True, timeout=420)
    print((p.stderr or '')[-400:], file=sys.stderr)
    token = (p.stdout or '').strip().splitlines()[-1] if p.stdout.strip() else ''
    if not token:
        sys.exit('no token')
    hdr = {'X-Captcha-Key': token}
    if session:
        hdr['X-Captcha-Session-Id'] = session
    if rqtoken:
        hdr['X-Captcha-Rqtoken'] = rqtoken
    st2, txt2 = call(op, '/api/v9/auth/register', body, hdr)
    print('STEP2 %s %s' % (st2, txt2[:800]), file=sys.stderr)
    print(json.dumps({'status': st2, 'body': txt2[:800]}))


if __name__ == '__main__':
    main()
