// qp_solve.js — QuantumProxies register: find the gap by template-matching the piece
// against the background, drag the handle 1:1 to that x, then submit.
//   node qp_solve.js --email=x --password=y [--dry]   (--dry = locate only, no drag/submit)
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const arg = (n, d = null) => {
  const hit = process.argv.find((a) => a.startsWith('--' + n + '='));
  return hit ? hit.slice(n.length + 3) : d;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const email = arg('email'), password = arg('password');
  const dry = process.argv.includes('--dry');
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
  await page.waitForTimeout(4000);
  for (const t of ['Accept all', 'Necessary only']) {
    const b = page.getByText(t, { exact: true }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); } catch (e) {} break; }
  }
  // wait for the puzzle
  for (let i = 0; i < 20; i++) {
    const has = await page.getByText('Slide the piece into the gap', { exact: false }).count();
    if (has) break;
    await sleep(1000);
  }
  await sleep(1500);

  const loc = await page.evaluate(async () => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.startsWith('data:image/png'));
    const bg = imgs.find((i) => i.width >= 300);
    const piece = imgs.find((i) => i !== bg && i.style.position === 'absolute');
    if (!bg || !piece) return { err: 'imgs missing', n: imgs.length };
    const load = async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; };
    const c = document.createElement('canvas'); c.width = 320; c.height = 160;
    const g = c.getContext('2d', { willReadFrequently: true });
    const bgImg = await load(bg.src), pcImg = await load(piece.src);
    g.drawImage(bgImg, 0, 0, 320, 160);
    const B = g.getImageData(0, 0, 320, 160).data;

    const pc = document.createElement('canvas'); pc.width = pcImg.width; pc.height = pcImg.height;
    const pg = pc.getContext('2d', { willReadFrequently: true });
    pg.drawImage(pcImg, 0, 0);
    const P = pg.getImageData(0, 0, pcImg.width, pcImg.height).data;

    const alphaMask = [];
    for (let i = 3; i < P.length; i += 4) alphaMask.push(P[i] > 200);
    const opaque = alphaMask.filter(Boolean).length;
    if (!opaque) return { err: 'piece fully transparent' };

    // piece box in page coords (its CSS left/top), find its opaque bbox inside the bitmap
    const left = parseInt((piece.style.left || '0'), 10);
    const top = parseInt((piece.style.top || '0'), 10);
    let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
    for (let y = 0; y < pcImg.height; y++) for (let x = 0; x < pcImg.width; x++) {
      if (alphaMask[y * pcImg.width + x]) { if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    }

    const at = (x, y) => { if (x < 0 || y < 0 || x >= 320 || y >= 160) return null; const i = (y * 320 + x) * 4; return [B[i], B[i + 1], B[i + 2]]; };
    // The gap is drawn as a bright outline in the shape of the piece's silhouette.
    // Score each candidate x by the mean brightness of the silhouette's EDGE pixels.
    const edge = [];
    for (let y = 0; y < pcImg.height; y++) {
      for (let x = 0; x < pcImg.width; x++) {
        const k = y * pcImg.width + x;
        if (!alphaMask[k]) continue;
        let isEdge = false;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= pcImg.width || ny >= pcImg.height) { isEdge = true; break; }
          if (!alphaMask[ny * pcImg.width + nx]) { isEdge = true; break; }
        }
        if (isEdge) edge.push([x, y]);
      }
    }
    let best = { score: -1e9, x: 0 };
    const y0 = top + miny;
    for (let tx = -minx; tx <= 320 - pcImg.width; tx++) {
      let s = 0, n = 0;
      for (const [x, y] of edge) {
        const b = at(tx + x, y0 + y - miny);
        if (!b) continue;
        s += (b[0] + b[1] + b[2]) / 3; n++;
      }
      const score = n ? s / n : -1e9;
      if (score > best.score) best = { score, x: tx };
    }
    return { pieceLeft: left, pieceTop: top, bbox: { minx, miny, maxx, maxy }, bestX: best.x, score: Math.round(best.score), edgePx: edge.length, opaque };
  });

  console.log('LOCATE', JSON.stringify(loc));
  if (loc.err) { await ctx.close(); return; }
  if (dry) { await ctx.close(); return; }

  if (email) await page.locator('input[type=email], input[placeholder*=Email i]').first().fill(email);
  const pw = page.locator('input[type=password]');
  if (password && (await pw.count()) >= 1) await pw.nth(0).fill(password);
  if (password && (await pw.count()) >= 2) await pw.nth(1).fill(password);

  const btn = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((e) => { const r = e.getBoundingClientRect(); return Math.round(r.width) === 44 && Math.round(r.height) === 44; });
    if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  if (!btn) { console.log('NO BUTTON'); await ctx.close(); return; }
  const need = loc.bestX - loc.pieceLeft;
  console.log('DRAG', need);
  const sx = btn.x + btn.w / 2, sy = btn.y + btn.h / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  for (let i = 1; i <= 30; i++) { await page.mouse.move(sx + (need * i) / 30, sy + (Math.random() - 0.5) * 0.6); await sleep(15); }
  await sleep(300);
  if (process.argv.includes('--hold')) {
    await page.screenshot({ path: '/tmp/qp-held.png', clip: { x: 484, y: 300, width: 340, height: 320 } });
    console.log('HELD LOCATE', JSON.stringify(loc), 'drag', need);
    await ctx.close();
    return;
  }
  await page.mouse.up();
  await sleep(2500);

  const msg = await page.evaluate(() => (document.body.innerText || '').match(/Solve the puzzle[^\n]*|Verif[^\n]*|verified[^\n]*/i)?.[0] || null);
  console.log('AFTER DRAG MSG', msg);
  const b = page.getByText('Sign Up', { exact: true }).last();
  if (await b.count()) await b.click({ timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(9000);
  console.log('URL', page.url());
  console.log('TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700));
  await page.screenshot({ path: '/tmp/qp-solve.png' });
  await ctx.close();
})();
