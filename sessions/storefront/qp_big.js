// qp_big.js — save a 3x-scaled, grid-overlaid copy of the captcha so the gap/piece can be measured by eye.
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
  const out = await page.evaluate(() => {
    const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('data:image/png') && i.width >= 300);
    if (!img) return null;
    const S = 3;
    const c = document.createElement('canvas');
    c.width = 320 * S; c.height = 160 * S;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, c.width, c.height);
    // 20px source grid (=60px scaled), labelled ticks every 20 px
    g.font = '11px monospace';
    for (let x = 0; x <= 320; x += 20) {
      g.strokeStyle = 'rgba(255,0,0,0.35)';
      g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, c.height); g.stroke();
      g.fillStyle = '#f00';
      g.fillText(String(x), x * S + 2, 12);
    }
    for (let y = 0; y <= 160; y += 20) {
      g.strokeStyle = 'rgba(255,0,0,0.35)';
      g.beginPath(); g.moveTo(0, y * S); g.lineTo(c.width, y * S); g.stroke();
      g.fillStyle = '#f00';
      g.fillText(String(y), 2, y * S + 22);
    }
    return c.toDataURL('image/png');
  });
  if (!out) { console.log('NO IMG'); await ctx.close(); return; }
  fs.writeFileSync('/tmp/qp-cap-big.png', Buffer.from(out.split(',')[1], 'base64'));
  console.log('SAVED /tmp/qp-cap-big.png');
  await ctx.close();
})();
