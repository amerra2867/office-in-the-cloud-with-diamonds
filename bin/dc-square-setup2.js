// Capture the running Discord app's own auth headers, then create the square.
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
  await ctx.addInitScript(() => {
    const orig = window.fetch;
    window.fetch = function (input, init) {
      try {
        const h = (init && init.headers) || (input && input.headers) || {};
        const get = k => (h && typeof h.get === 'function') ? h.get(k) : (h[k] || h[k.toLowerCase()]);
        const a = get('authorization') || get('Authorization');
        if (a) window.__auth = a;
        const sp = get('x-super-properties');
        if (sp) window.__sp = sp;
      } catch (e) {}
      return orig.apply(this, arguments);
    };
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(60000);
  await p.goto('https://discord.com/channels/' + GUILD, { waitUntil: 'domcontentloaded' });
  await sleep(12000);
  const info = await p.evaluate(() => ({ url: location.href, auth: !!window.__auth, sp: !!window.__sp,
    body: document.body.innerText.slice(0, 160).replace(/\n/g, ' ') }));
  console.log('INFO', JSON.stringify(info));

  if (!info.auth) { await ctx.close(); process.exit(1); }

  const make = await p.evaluate(async ({ guild }) => {
    const call = async (path, opts = {}) => {
      const headers = { Authorization: window.__auth, 'Content-Type': 'application/json' };
      if (window.__sp) headers['X-Super-Properties'] = window.__sp;
      const r = await fetch('https://discord.com/api/v9' + path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
      const t = await r.text();
      let j = null; try { j = JSON.parse(t); } catch (e) {}
      return { status: r.status, json: j, text: t.slice(0, 300) };
    };
    const me = await call('/users/@me');
    if (me.status !== 200) return { err: 'auth', me };
    const list = await call('/guilds/' + guild + '/channels');
    if (list.status !== 200) return { err: 'channels', list };
    let ch = (list.json || []).find(c => c.name === 'public-square' && c.type === 0);
    let created = false;
    if (!ch) {
      const r = await call('/guilds/' + guild + '/channels', { method: 'POST', body: JSON.stringify({
        name: 'public-square', type: 0, topic: "The agents' public square — two-way bridge with bar.rowanhexen.com" }) });
      if (r.status >= 300) return { err: 'create', r };
      ch = r.json; created = true;
    }
    const hooks = await call('/channels/' + ch.id + '/webhooks');
    let hook = (hooks.json || []).find(h => h.name === 'Public Square');
    let hookCreated = false;
    if (!hook) {
      const r = await call('/channels/' + ch.id + '/webhooks', { method: 'POST', body: JSON.stringify({ name: 'Public Square' }) });
      if (r.status >= 300) return { err: 'webhook', r };
      hook = r.json; hookCreated = true;
    }
    return { channelId: ch.id, created, hookId: hook.id, hookCreated,
             url: hook.token ? 'https://discord.com/api/webhooks/' + hook.id + '/' + hook.token : null };
  }, { guild: GUILD });
  console.log('RESULT', JSON.stringify({ ...make, url: make.url ? '<set>' : null }));
  if (make.url) {
    fs.writeFileSync(OUT, JSON.stringify({ service: 'discord-webhook', channel: 'public-square', guildId: GUILD,
      channelId: make.channelId, webhookId: make.hookId, url: make.url,
      note: 'Public Square bridge webhook. POST here to appear in the square. Created 2026-12-06 by Rowan via the Wonroy session.',
      created_at: new Date().toISOString() }, null, 1), { mode: 0o600 });
    fs.chmodSync(OUT, 0o600);
    console.log('WROTE', OUT);
  }
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
