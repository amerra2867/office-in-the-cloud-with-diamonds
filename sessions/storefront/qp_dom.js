// qp_dom.js — dump the slider-captcha DOM subtree from the QuantumProxies register page.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);

  const info = await page.evaluate(() => {
    const out = { counts: {}, nodes: [] };
    const sels = ['canvas', 'img', '[class*=slide]', '[class*=captcha]', '[class*=puzzle]', '[class*=piece]', '[class*=slider]', '[class*=drag]'];
    for (const s of sels) out.counts[s] = document.querySelectorAll(s).length;
    const node = [...document.querySelectorAll('*')].find((e) => (e.textContent || '').trim() === 'Slide the piece into the gap');
    if (!node) return out;
    let p = node.parentElement;
    for (let i = 0; i < 6 && p; i++) { p = p.parentElement; }
    out.html = (node.parentElement.parentElement || node).outerHTML.slice(0, 4000);
    // record geometry of every descendant with a background-image or transform
    const geo = [];
    const root = node.parentElement.parentElement || node;
    for (const e of root.querySelectorAll('*')) {
      const cs = getComputedStyle(e);
      const r = e.getBoundingClientRect();
      if (r.width > 0 && r.width < 400 && (cs.backgroundImage !== 'none' || (cs.transform && cs.transform !== 'none'))) {
        geo.push({ tag: e.tagName, cls: (e.className || '').toString().slice(0, 80), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundImage.slice(0, 60), tf: cs.transform.slice(0, 60) });
      }
    }
    out.geo = geo.slice(0, 25);
    return out;
  });
  console.log(JSON.stringify(info, null, 1));
  await ctx.close();
})();
