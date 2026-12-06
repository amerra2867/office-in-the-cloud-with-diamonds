// qp_drag2.js — drag the handle button, then report piece offset and whether the puzzle reset.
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

  const state = () => page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.startsWith('data:image/png'));
    const bg = imgs.find((i) => i.width >= 300);
    const piece = imgs.find((i) => i !== bg && i.style.position === 'absolute');
    const btn = [...document.querySelectorAll('button')].find((b) => b.getBoundingClientRect().width === 44 && b.getBoundingClientRect().height === 44);
    const br = btn ? btn.getBoundingClientRect() : null;
    const label = [...document.querySelectorAll('span')].find((s) => (s.textContent || '').includes('Slide the piece'));
    return {
      bg: bg ? bg.src.slice(-40) : null,
      pieceLeft: piece ? piece.style.left : null,
      pieceTop: piece ? piece.style.top : null,
      btn: br ? { x: br.x, y: br.y, w: br.width, h: br.height } : null,
      label: label ? label.textContent.trim() : null,
    };
  });

  const before = await state();
  console.log('BEFORE', JSON.stringify(before));
  if (!before.btn) { console.log('NO BUTTON'); await ctx.close(); return; }
  const sx = before.btn.x + before.btn.w / 2, sy = before.btn.y + before.btn.h / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(sx + (60 * i) / 12, sy); await page.waitForTimeout(22); }
  const held = await state();
  console.log('HELD', JSON.stringify(held));
  await page.mouse.up();
  await page.waitForTimeout(1500);
  const after = await state();
  console.log('AFTER', JSON.stringify(after));
  await page.screenshot({ path: '/tmp/qp-drag2.png' });
  await ctx.close();
})();
