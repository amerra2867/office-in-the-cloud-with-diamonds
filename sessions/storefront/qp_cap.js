// qp_cap.js — save the register-page captcha image to /tmp/qp-cap.png (no dragging).
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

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
  const data = await page.evaluate(() => {
    const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('data:image/png') && i.width >= 300);
    if (!img) return null;
    const r = img.getBoundingClientRect();
    return { src: img.src, x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!data) { console.log('NO CAPTCHA IMG'); await ctx.close(); return; }
  fs.writeFileSync('/tmp/qp-cap.png', Buffer.from(data.src.split(',')[1], 'base64'));
  console.log('SAVED /tmp/qp-cap.png box', data.w + 'x' + data.h, 'at', Math.round(data.x), Math.round(data.y));
  await ctx.close();
})();
