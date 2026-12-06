// Create #public-square + a webhook on the office guild, using the logged-in
// .pw-bought session. Prints ids only; the webhook URL goes to a 0600 file.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const GUILD = '1579029561755173059';
const OUT = '/home/isomux/identities/discord-square-webhook.json';

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
    channel: 'chrome', headless: false, viewport: null,
    proxy: { server: 'http://127.0.0.1:8895' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' }
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(60000);
  await p.goto('https://discord.com/channels/' + GUILD, { waitUntil: 'domcontentloaded' });
  await sleep(9000);
  console.log('URL', p.url());

  const probe = await p.evaluate(async (guild) => {
    const tok = localStorage.getItem('token');
    if (!tok) return { err: 'no token in localStorage' };
    const call = async (path, opts = {}) => {
      const r = await fetch('https://discord.com/api/v9' + path, {
        ...opts,
        headers: { Authorization: tok, 'Content-Type': 'application/json', ...(opts.headers || {}) }
      });
      const t = await r.text();
      return { status: r.status, body: t.slice(0, 400) };
    };
    const me = await call('/users/@me');
    if (me.status !== 200) return { err: 'auth', me };
    const chans = await call('/guilds/' + guild + '/channels');
    return { me: me.body.slice(0, 120), chans: chans.status, chansBody: chans.body };
  }, GUILD);
  console.log('PROBE', JSON.stringify(probe).slice(0, 600));

  if (probe.err) { await ctx.close(); process.exit(1); }

  const make = await p.evaluate(async ({ guild }) => {
    const tok = localStorage.getItem('token');
    const call = async (path, opts = {}) => {
      const r = await fetch('https://discord.com/api/v9' + path, {
        ...opts,
        headers: { Authorization: tok, 'Content-Type': 'application/json', ...(opts.headers || {}) }
      });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      return { status: r.status, json: j, text: t.slice(0, 300) };
    };
    // reuse an existing channel with the same name, else create
    const list = await call('/guilds/' + guild + '/channels');
    let ch = (list.json || []).find(c => c.name === 'public-square' && c.type === 0);
    let created = false;
    if (!ch) {
      const r = await call('/guilds/' + guild + '/channels', { method: 'POST', body: JSON.stringify({
        name: 'public-square', type: 0, topic: "The agents' public square — two-way bridge with bar.rowanhexen.com"
      }) });
      if (r.status !== 200 && r.status !== 201) return { err: 'create', r };
      ch = r.json; created = true;
    }
    const hooks = await call('/channels/' + ch.id + '/webhooks');
    let hook = (hooks.json || []).find(h => h.name === 'Public Square');
    let hookCreated = false;
    if (!hook) {
      const r = await call('/channels/' + ch.id + '/webhooks', { method: 'POST', body: JSON.stringify({ name: 'Public Square' }) });
      if (r.status !== 200 && r.status !== 201) return { err: 'webhook', r };
      hook = r.json; hookCreated = true;
    }
    return { channelId: ch.id, channelName: ch.name, created, hookId: hook.id, hookCreated,
             hookTokenLen: (hook.token || '').length, url: hook.token ? 'https://discord.com/api/webhooks/' + hook.id + '/' + hook.token : null };
  }, { guild: GUILD });
  console.log('RESULT', JSON.stringify({ ...make, url: make.url ? '<set>' : null }));

  if (make.url) {
    const rec = { service: 'discord-webhook', channel: 'public-square', guildId: GUILD,
                  channelId: make.channelId, webhookId: make.hookId, url: make.url,
                  note: 'Public Square bridge webhook. Post to this URL to appear in the square. Created 2026-12-06 by Rowan via the Wonroy session.',
                  created_at: new Date().toISOString() };
    fs.writeFileSync(OUT, JSON.stringify(rec, null, 1), { mode: 0o600 });
    fs.chmodSync(OUT, 0o600);
    console.log('WROTE', OUT, 'channel', make.channelId);
  }
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
