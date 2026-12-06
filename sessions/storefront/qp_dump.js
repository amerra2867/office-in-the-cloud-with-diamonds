// qp_dump.js — save background + piece images (3x, with grid) for inspection.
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
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.startsWith('data:image/png'));
    const bg = imgs.find((i) => i.width >= 300);
    const piece = imgs.find((i) => i !== bg && i.style.position === 'absolute');
    return { bg: bg && bg.src, piece: piece && piece.src, top: piece && piece.style.top, left: piece && piece.style.left };
  });
  if (!out.bg) { console.log('NO IMG'); await ctx.close(); return; }
  fs.writeFileSync('/tmp/qp-bg.png', Buffer.from(out.bg.split(',')[1], 'base64'));
  const big = await page.evaluate(async (src) => {
    const img = new Image(); img.src = src; await img.decode();
    const S = 3, w = 320 * S, h = 160 * S;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(img, 0, 0, w, h);
    g.font = '11px monospace';
    for (let x = 0; x <= 320; x += 20) { g.strokeStyle = 'rgba(255,0,0,.35)'; g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, h); g.stroke(); g.fillStyle = '#f00'; g.fillText(String(x), x * S + 2, 12); }
    for (let y = 0; y <= 160; y += 20) { g.strokeStyle = 'rgba(255,0,0,.35)'; g.beginPath(); g.moveTo(0, y * S); g.lineTo(w, y * S); g.stroke(); g.fillStyle = '#f00'; g.fillText(String(y), 2, y * S + 22); }
    return c.toDataURL('image/png');
  }, out.bg);
  fs.writeFileSync('/tmp/qp-bg-big.png', Buffer.from(big.split(',')[1], 'base64'));
  if (out.piece) fs.writeFileSync('/tmp/qp-piece.png', Buffer.from(out.piece.split(',')[1], 'base64'));
  console.log('SAVED bg/piece, pieceLeft', out.left, 'pieceTop', out.top);
  await ctx.close();
})();
