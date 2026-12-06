// 5sim helper driven through the signed-in .pw-5sim browser profile.
// The 5sim API is Cloudflare-gated for plain curl; the recorded working recipe
// (identities/5sim.json notes, 2026-12-04) is: in-page fetch with credentials,
// GET /v1/guest/csrf to mint the XSRF cookie, then user endpoints with the
// X-XSRF-TOKEN header. Never prints credentials.
// Usage: node 5sim-via-browser.js buy <product>          -> cheapest stocked activation
//        node 5sim-via-browser.js buyc <product> <cc>    -> force country (e.g. us)
//        node 5sim-via-browser.js check <id>             -> poll one activation for the SMS code
//        node 5sim-via-browser.js finish <id>            -> mark finished (frees the slot)
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const STATE = '/home/isomux/li-phone-state.json';
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const readState = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return {}; } };
const writeState = (o) => fs.writeFileSync(STATE, JSON.stringify(o, null, 1));

async function withProfile(fn) {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-5sim', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try { return await fn(ctx, p); }
  finally { await ctx.close().catch(() => {}); }
}

async function xsrf(p) {
  await p.goto('https://5sim.io/', { waitUntil: 'domcontentloaded', timeout: 40000 });
  await p.waitForTimeout(2500);
  return p.evaluate(async () => {
    await fetch('/v1/guest/csrf', { credentials: 'include' });
    const m = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  });
}

(async () => {
  const [cmd, arg, arg3] = process.argv.slice(2);
  const state = readState();
  if (cmd === 'buy' || cmd === 'buyc') {
    const product = arg || 'linkedin';
    const forced = cmd === 'buyc' ? (arg3 || 'us') : null;
    const out = await withProfile(async (ctx, p) => {
      const tok = await xsrf(p);
      if (!tok) return { error: 'no XSRF token (profile logged out?)' };
      let pick = null;
      if (forced) {
        pick = { country: forced, operator: 'any' };
      } else {
        const prices = await p.evaluate(async (prod) => {
          const r = await fetch('/v1/guest/prices?product=' + prod, { credentials: 'include', headers: { Accept: 'application/json' } });
          return r.json();
        }, product).catch(e => ({ fetchError: String(e).slice(0, 80) }));
        const byC = prices && prices[product] ? prices[product] : {};
        for (const [country, ops] of Object.entries(byC))
          for (const [op, price] of Object.entries(ops || {}))
            if (price > 0 && (!pick || price < pick.price)) pick = { country, operator: op, price };
        if (!pick) return { error: 'no stocked country/operator for ' + product, raw: JSON.stringify(prices).slice(0, 200) };
      }
      log('buying', product, pick.country, pick.operator);
      const bought = await p.evaluate(async ({ country, operator, prod, token }) => {
        const r = await fetch(`/v1/user/buy/activation/${country}/${operator}/${prod}`, {
          credentials: 'include', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': token },
        });
        return r.json();
      }, { ...pick, prod: product, token: tok }).catch(e => ({ error: String(e).slice(0, 80) }));
      return bought;
    });
    if (out && out.phone && out.id) {
      writeState({ ...state, stage: 'bought', phone: '+' + String(out.phone).replace(/^\+/, ''), id: out.id,
                   country: out.country || forced || '', price: out.price, at: new Date().toISOString() });
      log('BOUGHT id', out.id, 'phone', '+' + String(out.phone).replace(/^\+/, '').slice(0, 6) + '***');
    } else {
      writeState({ ...state, stage: 'buy_failed', error: JSON.stringify(out).slice(0, 300) });
      log('BUY_FAILED', JSON.stringify(out).slice(0, 200));
    }
  } else if (cmd === 'check') {
    const id = arg || state.id;
    const out = await withProfile(async (ctx, p) => {
      const tok = await xsrf(p);
      if (!tok) return { error: 'no XSRF token' };
      return p.evaluate(async ({ id, token }) => {
        const r = await fetch('/v1/user/check/' + id, { credentials: 'include', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': token } });
        return r.json();
      }, { id, token: tok });
    });
    const sms = (out && out.sms && out.sms[0]) || null;
    if (sms && sms.code) {
      writeState({ ...state, stage: 'code', code: String(sms.code), from: sms.from || '' });
      log('CODE', 'arrived (written to state)');
    } else {
      log('NOCODE', JSON.stringify(out).slice(0, 160));
    }
  } else if (cmd === 'finish') {
    const id = arg || state.id;
    await withProfile(async (ctx, p) => {
      const tok = await xsrf(p);
      if (!tok) return;
      await p.evaluate(async ({ id, token }) => {
        await fetch('/v1/user/finish/' + id, { credentials: 'include', headers: { Accept: 'application/json', 'X-XSRF-TOKEN': token } });
      }, { id, token: tok }).catch(() => {});
      log('FINISHED', id);
    });
    writeState({ ...readState(), stage: 'done' });
  } else {
    log('usage: buy <product> | buyc <product> <cc> | check <id> | finish <id>');
    process.exit(2);
  }
})();
