#!/usr/bin/env python3
"""Poll AgentLine for a free-trial US number, and take it the moment one appears.

AgentLine gives the first number free (7-day trial, 10 SMS) to any account that
has never paid. The pool is intermittent: provisioning returns
"No free-trial number is available right now". This polls until one lands, then
stores it and messages Telegram once.

State: /home/isomux/identities/agentline-number.json
Log:   /home/isomux/rowan-watch/agentline-trial.log
"""
import json
import os
import subprocess
import time
import urllib.error
import urllib.request

BASE = "https://api.agentline.cloud"
STATE = "/home/isomux/identities/agentline.json"
OUT = "/home/isomux/identities/agentline-number.json"
LOG = "/home/isomux/rowan-watch/agentline-trial.log"
AGENT = "agt_OWOBAZcX9OuF6KWM"
AREA_CODES = ["212", "415", "305", "206", "646", "917", "312", "404", "617", "702", "213", "512"]


def key():
    return json.load(open(STATE))["new_account"]["api_key"]


def post(path, body):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(),
                                headers={"Authorization": "Bearer " + key(),
                                         "Content-Type": "application/json"})
    try:
        return json.load(urllib.request.urlopen(req, timeout=40)), 200
    except urllib.error.HTTPError as e:
        return json.loads(e.read().decode() or "{}"), e.code


def log(msg):
    line = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()) + " " + msg
    with open(LOG, "a") as f:
        f.write(line + "\n")


def main():
    if os.path.exists(OUT):
        return
    attempts = [{}] + [{"area_code": a} for a in AREA_CODES]
    for extra in attempts:
        body = {"agent_id": AGENT, "country": "US", "number_type": "local"}
        body.update(extra)
        res, code = post("/v1/numbers", body)
        if code == 200 and (res.get("phone_number") or res.get("number")):
            json.dump(res, open(OUT, "w"), indent=1)
            num = res.get("phone_number") or res.get("number")
            log("GOT " + str(num))
            subprocess.run(["python3", "/home/isomux/tg.py", "send",
                            "AgentLine gave us a free US number: %s (id %s). Trial: 7 days, 10 SMS. "
                            "This is a real carrier number — the Discord phone field can take it."
                            % (num, res.get("id"))], timeout=60)
            return
        log("miss %s %s" % (extra.get("area_code", "any"), str(res.get("detail"))[:80]))


if __name__ == "__main__":
    main()
