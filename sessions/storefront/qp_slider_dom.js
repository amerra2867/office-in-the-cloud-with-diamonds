// qp_slider_dom.js — print the slider widget structure and the captcha container attributes.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  const out = await page.evaluate(() => {
    const label = [...document.querySelectorAll('*')].find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Slide the piece into the gap');
    if (!label) return { err: 'no label' };
    const walk = (el, depth) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const rows = [`${'  '.repeat(depth)}<${el.tagName.toLowerCase()} class="${(el.className || '').toString().slice(0, 60)}" style="${(el.getAttribute('style') || '').slice(0, 160)}" rect=${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)}x${Math.round(r.height)} cursor=${cs.cursor}>`];
      if (depth < 3) for (const c of el.children) rows.push(walk(c, depth + 1));
      return rows.join('\n');
    };
    let root = label;
    for (let i = 0; i < 2; i++) root = root.parentElement;
    return { html: walk(root, 0).slice(0, 5000) };
  });
  console.log(out.html || JSON.stringify(out));
  await ctx.close();
})();
