// qp_fiber.js — walk up the React fiber tree from the piece img and dump ancestor props/state.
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
    if (!img) return { err: 'no piece' };
    const key = Object.keys(img).find((k) => k.startsWith('__reactFiber'));
    let f = img[key];
    const slim = (o, depth = 0) => {
      if (o == null) return o;
      if (typeof o === 'string') return o.length > 32 ? `<str:${o.length}>` : o;
      if (typeof o === 'number' || typeof o === 'boolean') return o;
      if (typeof o === 'function' || typeof o === 'symbol') return undefined;
      if (depth > 2) return '<deep>';
      if (Array.isArray(o)) return o.slice(0, 8).map((v) => slim(v, depth + 1));
      if (typeof o === 'object') {
        const r = {};
        for (const k of Object.keys(o).slice(0, 20)) { const v = slim(o[k], depth + 1); if (v !== undefined) r[k] = v; }
        return r;
      }
      return undefined;
    };
    const names = [];
    const chain = [];
    for (let i = 0; i < 14 && f; i++, f = f.return) {
      const name = typeof f.elementType === 'function' ? (f.elementType.name || 'anon') : String(f.elementType);
      names.push(name);
      const entry = { i, name, props: slim(f.memoizedProps) };
      if (f.memoizedState && typeof f.memoizedState === 'object' && f.memoizedState.memoizedState !== undefined) {
        entry.state = slim(f.memoizedState.memoizedState);
      }
      chain.push(entry);
    }
    let hooks = [];
    let token = null;
    let g = img[key];
    for (let i = 0; i < 8 && g; i++, g = g.return) {
      const ms = g.memoizedState && g.memoizedState.memoizedState;
      if (ms && typeof ms === 'object' && typeof ms.token === 'string') {
        token = ms.token;
        let h = g.memoizedState;
        for (let n = 0; h && n < 20; n++, h = h.next) {
          const v = h.memoizedState;
          try { hooks.push(slim(v)); } catch (e) { hooks.push('<unreadable>'); }
        }
        break;
      }
    }
    return { names, chain, token, hooks };
  });
  if (out.chain) {
    if (out.token) console.log('TOKEN', out.token);
    if (out.hooks) out.hooks.forEach((h, i) => console.log('HOOK', i, JSON.stringify(h).slice(0, 300)));
    for (const e of out.chain.slice(3)) console.log('###', e.i, e.name, JSON.stringify(e.props).slice(0, 900), 'STATE', JSON.stringify(e.state || null).slice(0, 700));
  } else console.log(JSON.stringify(out).slice(0, 500));
  await ctx.close();
})();
