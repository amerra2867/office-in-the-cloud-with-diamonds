// qp_props.js — look for the puzzle answer in React props/fiber state on the captcha img.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await sleep(7000);
  const out = await page.evaluate(() => {
    const img = [...document.querySelectorAll('img')].find((i) => i.style.position === 'absolute' && i.src.startsWith('data:image/png'));
    if (!img) return { err: 'no piece img' };
    const res = {};
    const keys = Object.keys(img).filter((k) => k.startsWith('__react'));
    res.reactKeys = keys;
    const slim = (o, depth = 0) => {
      if (o == null) return String(o);
      if (typeof o === 'string') return o.length > 40 ? `<str:${o.length}>` : o;
      if (typeof o === 'number' || typeof o === 'boolean') return o;
      if (depth > 2) return '<deep>';
      if (Array.isArray(o)) return o.slice(0, 6).map((v) => slim(v, depth + 1));
      if (typeof o === 'object') {
        const r = {};
        for (const k of Object.keys(o).slice(0, 14)) {
          const v = o[k];
          if (typeof v === 'function') continue;
          r[k] = slim(v, depth + 1);
        }
        return r;
      }
      return typeof o;
    };
    for (const k of keys) {
      try { res[k] = slim(img[k]); } catch (e) { res[k] = 'ERR ' + e.message; }
    }
    return res;
  });
  console.log(JSON.stringify(out, null, 1).slice(0, 4000));
  await ctx.close();
})();
