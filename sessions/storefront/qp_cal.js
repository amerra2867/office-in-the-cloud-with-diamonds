// qp_cal.js — measure how far the captcha piece moves per mouse pixel.
// Saves before/mid captcha images while the handle is held 60px right, then returns it.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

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

  const grab = async () => {
    const src = await page.evaluate(() => {
      const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('data:image/png') && i.width >= 300);
      return img ? img.src : null;
    });
    return src;
  };
  const before = await grab();
  if (!before) { console.log('NO IMG'); await ctx.close(); return; }
  fs.writeFileSync('/tmp/qp-cal-before.png', Buffer.from(before.split(',')[1], 'base64'));

  const coords = await page.evaluate(() => {
    const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('data:image/png') && i.width >= 300);
    if (!img) return null;
    const r = img.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!coords) { console.log('NO HANDLE'); await ctx.close(); return; }
  const sx = coords.x + coords.w / 2, sy = coords.y + coords.h / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(sx + (60 * i) / 12, sy); await page.waitForTimeout(20); }
  await page.waitForTimeout(800);
  const mid = await grab();
  if (mid) fs.writeFileSync('/tmp/qp-cal-mid.png', Buffer.from(mid.split(',')[1], 'base64'));
  for (let i = 12; i >= 0; i--) { await page.mouse.move(sx + (60 * i) / 12, sy); await page.waitForTimeout(15); }
  await page.mouse.up();
  await page.waitForTimeout(500);
  console.log('SAVED /tmp/qp-cal-before.png /tmp/qp-cal-mid.png');
  await ctx.close();
})();
