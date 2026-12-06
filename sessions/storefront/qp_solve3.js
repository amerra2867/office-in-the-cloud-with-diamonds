// qp_solve3.js — the gap is a translucent white patch at y=pieceY. Score each x by
// (mean brightness inside a piece-sized window) - (mean brightness of a ring around it).
//   node qp_solve3.js [--email=.. --password=..] [--hold] [--dry]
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
  page.on('response', async (r) => {
    try {
      const u = r.url();
      if (u.startsWith('data:') || /\.(png|jpg|svg|woff2?|css|js)(\?|$)/.test(u)) return;
      const ct = r.headers()['content-type'] || '';
      if (!/json|text/.test(ct)) return;
      const body = (await r.text()).slice(0, 400);
      if (/captcha|verify|challenge|slide|register/i.test(u) || /captcha|token|success/i.test(body)) console.log('NET', r.status(), u.slice(0, 110), body.replace(/\s+/g, ' ').slice(0, 300));
    } catch (e) {}
  });
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await sleep(5000);
  for (const t of ['Accept all', 'Necessary only']) {
    const b = page.getByText(t, { exact: true }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); } catch (e) {} break; }
  }
  for (let i = 0; i < 15; i++) { if (await page.getByText('Slide the piece into the gap', { exact: false }).count()) break; await sleep(1000); }

  const loc = await page.evaluate(async () => {
    const img = [...document.querySelectorAll('img')].find((i) => i.style.position === 'absolute' && i.src.startsWith('data:image/png'));
    const bgImg = [...document.querySelectorAll('img')].find((i) => !i.style.position && i.src.startsWith('data:image/png'));
    if (!img || !bgImg) return { err: 'imgs missing' };
    // read the challenge state from the React fiber (background, pieceY, piece, offset)
    const key = Object.keys(img).find((k) => k.startsWith('__reactFiber'));
    let g = img[key], st = null;
    for (let i = 0; i < 10 && g; i++, g = g.return) {
      const ms = g.memoizedState && g.memoizedState.memoizedState;
      if (ms && typeof ms === 'object' && typeof ms.token === 'string') { st = ms; break; }
    }
    const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const c = document.createElement('canvas'); c.width = 320; c.height = 160;
    const ctx2 = c.getContext('2d', { willReadFrequently: true });
    ctx2.drawImage(await load(st ? st.background : bgImg.src), 0, 0, 320, 160);
    const B = ctx2.getImageData(0, 0, 320, 160).data;
    const L = (x, y) => { if (x < 0 || y < 0 || x >= 320 || y >= 160) return null; const i = (y * 320 + x) * 4; return (B[i] + B[i + 1] + B[i + 2]) / 3; };
    const size = st ? st.piece : 48;
    const y0 = st ? st.pieceY : 69;
    const off = st ? st.offset : 10;
    const scores = [];
    for (let x = -off; x <= 320 - size - off; x++) {
      let inSum = 0, inSq = 0, inN = 0, ringSum = 0, ringN = 0;
      for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) {
        const v = L(x + dx, y0 + dy); if (v != null) { inSum += v; inSq += v * v; inN++; }
      }
      for (let dy = -6; dy < size + 6; dy++) for (let dx = -6; dx < size + 6; dx++) {
        const inner = dx >= 0 && dx < size && dy >= 0 && dy < size;
        if (inner) continue;
        const v = L(x + dx, y0 + dy); if (v != null) { ringSum += v; ringN++; }
      }
      const meanIn = inSum / inN, meanRing = ringSum / ringN;
      const stdIn = Math.sqrt(Math.max(0, inSq / inN - meanIn * meanIn));
      const s = Math.abs(meanIn - meanRing) / (stdIn + 4);
      scores.push({ x, s: Math.round(s * 100) / 100 });
    }
    scores.sort((a, b) => b.s - a.s);
    return { top: scores.slice(0, 5), pieceLeft: parseInt(img.style.left, 10), pieceTop: y0, size, off };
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
  const target = Math.max(0, Math.min(262, loc.top[0].x));
  const need = target - loc.pieceLeft;
  console.log('TARGET', target, 'DRAG', need);
  const sx = btn.x + btn.w / 2, sy = btn.y + btn.h / 2;
  await page.mouse.move(sx, sy); await page.mouse.down();
  for (let i = 1; i <= 30; i++) { await page.mouse.move(sx + (need * i) / 30, sy + (Math.random() - 0.5) * 0.6); await sleep(16); }
  await sleep(250);
  if (hold) { await page.screenshot({ path: '/tmp/qp3-held.png', clip: { x: btn.x - 1, y: btn.y - 190, width: 322, height: 240 } }); console.log('HELD'); await ctx.close(); return; }
  await page.mouse.up();
  await sleep(2500);
  const b2 = page.getByText('Sign Up', { exact: true }).last();
  if (await b2.count()) await b2.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(9000);
  console.log('URL', page.url());
  console.log('MSG', (await page.evaluate(() => document.body.innerText || '')).match(/[^\n]*(puzzle|verif|exist|error)[^\n]*/i)?.[0] || 'none');
  await page.screenshot({ path: '/tmp/qp3-result.png' });
  await ctx.close();
})();
