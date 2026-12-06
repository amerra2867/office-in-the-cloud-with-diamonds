// qp_map.js — ASCII map of the captcha image to locate the gap and the piece.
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

  const res = await page.evaluate(async () => {
    const img = [...document.querySelectorAll('img')].find((i) => i.src.startsWith('data:image/png') && i.width >= 300);
    if (!img) return { err: 'no img' };
    const c = document.createElement('canvas');
    c.width = 320; c.height = 160;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0, 320, 160);
    const d = g.getImageData(0, 0, 320, 160).data;
    const px = (x, y) => { const i = (y * 320 + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };

    // brightness map, 64x32 cells of 5x5
    const rows = [];
    for (let y = 0; y < 160; y += 5) {
      let line = '';
      for (let x = 0; x < 320; x += 5) {
        let s = 0;
        for (let dy = 0; dy < 5; dy++) for (let dx = 0; dx < 5; dx++) { const [r, gg, b] = px(x + dx, y + dy); s += (r + gg + b) / 3; }
        const v = s / 25;
        line += v > 220 ? '#' : v > 170 ? '+' : v > 120 ? '.' : ' ';
      }
      rows.push(line);
    }

    // whiteness components (r,g,b all > 210) — gap outline, logo text, icon
    const W = 320, H = 160, seen = new Uint8Array(W * H), comps = [];
    const white = (x, y) => { const [r, gg, b] = px(x, y); return r > 205 && gg > 205 && b > 205; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (seen[y * W + x] || !white(x, y)) continue;
      const stack = [[x, y]]; let n = 0, minx = x, maxx = x, miny = y, maxy = y;
      while (stack.length) {
        const [cx, cy] = stack.pop();
        const k = cy * W + cx;
        if (cx < 0 || cy < 0 || cx >= W || cy >= H || seen[k] || !white(cx, cy)) continue;
        seen[k] = 1; n++;
        if (cx < minx) minx = cx; if (cx > maxx) maxx = cx;
        if (cy < miny) miny = cy; if (cy > maxy) maxy = cy;
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }
      if (n > 40) comps.push({ n, x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1 });
    }
    comps.sort((a, b) => b.n - a.n);
    return { rows, comps: comps.slice(0, 8) };
  });
  console.log(res.rows ? res.rows.join('\n') : JSON.stringify(res));
  console.log('--- white components (n,x,y,w,h) ---');
  for (const c of res.comps || []) console.log(c.n, c.x, c.y, c.w, c.h);
  await ctx.close();
})();
