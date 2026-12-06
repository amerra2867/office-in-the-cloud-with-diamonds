// qp_scan.js — hold the slider at several x positions and screenshot each, so the true
// gap alignment can be read by eye. Nothing is released, so the puzzle is not consumed.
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
  page.setDefaultTimeout(60000);
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);
  for (const t of ['Accept all', 'Necessary only']) {
    const b = page.getByText(t, { exact: true }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); } catch (e) {} break; }
  }
  for (let i = 0; i < 15; i++) { if (await page.getByText('Slide the piece into the gap', { exact: false }).count()) break; await page.waitForTimeout(1000); }

  const state = () => page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.startsWith('data:image/png'));
    const bg = imgs.find((i) => i.width >= 300);
    const piece = imgs.find((i) => i !== bg && i.style.position === 'absolute');
    const btn = [...document.querySelectorAll('button')].find((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width) === 44 && Math.round(r.height) === 44; });
    const br = btn.getBoundingClientRect();
    return { pieceLeft: parseInt(piece.style.left, 10), pieceTop: parseInt(piece.style.top, 10), btn: { x: br.x, y: br.y, w: br.width, h: br.height } };
  });

  const s0 = await state();
  console.log('START', JSON.stringify(s0));
  const sx = s0.btn.x + s0.btn.w / 2, sy = s0.btn.y + s0.btn.h / 2;
  const clip = { x: s0.btn.x - 1, y: s0.btn.y - 190, width: 322, height: 240 };
  await page.screenshot({ path: '/tmp/qp-scan-0-start.png', clip });
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  const targets = [120, 160, 200, 240, 280];
  for (const t of targets) {
    const cur = (await state()).pieceLeft;
    const delta = t - cur;
    const steps = Math.max(4, Math.round(Math.abs(delta) / 8));
    for (let i = 1; i <= steps; i++) { await page.mouse.move(sx + (t - s0.pieceLeft) * i / steps, sy); await page.waitForTimeout(14); }
    await page.waitForTimeout(350);
    const st = await state();
    await page.screenshot({ path: `/tmp/qp-scan-${t}.png`, clip });
    console.log('AT', t, 'pieceLeft', st.pieceLeft);
  }
  await ctx.close();
})();
