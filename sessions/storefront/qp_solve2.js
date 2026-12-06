// qp_solve2.js — locate the gap silhouette by boundary contrast, drag there, submit.
//   node qp_solve2.js --email=.. --password=.. [--hold] [--dry]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const arg = (n, d = null) => { const h = process.argv.find((a) => a.startsWith('--' + n + '=')); return h ? h.slice(n.length + 3) : d; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const email = arg('email'), password = arg('password');
  const hold = process.argv.includes('--hold'), dry = process.argv.includes('--dry');
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(60000);
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await sleep(5000);
  for (const t of ['Accept all', 'Necessary only']) {
    const b = page.getByText(t, { exact: true }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); } catch (e) {} break; }
  }
  for (let i = 0; i < 15; i++) { if (await page.getByText('Slide the piece into the gap', { exact: false }).count()) break; await sleep(1000); }

  const loc = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.startsWith('data:image/png'));
    const bg = imgs.find((i) => i.width >= 300);
    const piece = imgs.find((i) => i !== bg && i.style.position === 'absolute');
    if (!bg || !piece) return { err: 'imgs missing' };
    const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const c = document.createElement('canvas'); c.width = 320; c.height = 160;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(await load(bg.src), 0, 0, 320, 160);
    const B = g.getImageData(0, 0, 320, 160).data;
    const pc = document.createElement('canvas'); pc.width = piece.naturalWidth; pc.height = piece.naturalHeight;
    const pg = pc.getContext('2d', { willReadFrequently: true });
    pg.drawImage(await load(piece.src), 0, 0);
    const P = pg.getImageData(0, 0, pc.width, pc.height).data;
    const W = pc.width, H = pc.height;
    const mask = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) mask[i] = P[i * 4 + 3] > 180 ? 1 : 0;
    // boundary pairs: inside pixel + its first outside neighbour
    const pairs = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!mask[y * W + x]) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        if (!mask[ny * W + nx]) pairs.push([x, y, nx, ny]);
      }
    }
    const L = (x, y) => { if (x < 0 || y < 0 || x >= 320 || y >= 160) return null; const i = (y * 320 + x) * 4; return (B[i] + B[i + 1] + B[i + 2]) / 3; };
    const left = parseInt(piece.style.left || '0', 10), top = parseInt(piece.style.top || '0', 10);
    let minx = 1e9;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x] && x < minx) minx = x;
    const y0 = top;
    let best = { s: -1e9, x: 0 };
    for (let tx = -minx; tx <= 320 - W; tx++) {
      let s = 0, n = 0;
      for (const [x, y, nx, ny] of pairs) {
        const a = L(tx + x, y0 + y), b = L(tx + nx, y0 + ny);
        if (a == null || b == null) continue;
        s += Math.abs(a - b); n++;
      }
      const v = n ? s / n : -1e9;
      if (v > best.s) best = { s: v, x: tx };
    }
    return { pieceLeft: left, pieceTop: top, bestX: best.x, score: Math.round(best.s), pairs: pairs.length };
  });
  console.log('LOCATE', JSON.stringify(loc));
  if (loc.err || dry) { await ctx.close(); return; }

  if (email) await page.locator('input[type=email], input[placeholder*=Email i]').first().fill(email);
  const pw = page.locator('input[type=password]');
  if (password && (await pw.count()) >= 1) await pw.nth(0).fill(password);
  if (password && (await pw.count()) >= 2) await pw.nth(1).fill(password);

  const btn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width) === 44 && Math.round(r.height) === 44; });
    if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!btn) { console.log('NO BUTTON'); await ctx.close(); return; }
  const target = Math.max(0, Math.min(262, loc.bestX - 10));
  const need = target - loc.pieceLeft;
  console.log('TARGET', target, 'DRAG', need);
  const sx = btn.x + btn.w / 2, sy = btn.y + btn.h / 2;
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let i = 1; i <= 30; i++) { await page.mouse.move(sx + (need * i) / 30, sy + (Math.random() - 0.5) * 0.6); await sleep(16); }
  await sleep(250);
  if (hold) { await page.screenshot({ path: '/tmp/qp2-held.png', clip: { x: btn.x - 1, y: btn.y - 190, width: 322, height: 240 } }); console.log('HELD'); await ctx.close(); return; }
  await page.mouse.up();
  await sleep(2500);
  const b2 = page.getByText('Sign Up', { exact: true }).last();
  if (await b2.count()) await b2.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(9000);
  console.log('URL', page.url());
  console.log('MSG', (await page.evaluate(() => document.body.innerText || '')).match(/[^\n]*(puzzle|verif|exist|error)[^\n]*/i)?.[0] || 'none');
  await page.screenshot({ path: '/tmp/qp2-result.png' });
  await ctx.close();
})();
