// cf_pass.js — open a Cloudflare-protected page in the headful browser and try to clear Turnstile.
//   node cf_pass.js <profileDir> <url> [--wait=ms]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const profile = process.argv[2];
  const url = process.argv[3];
  const waitArg = process.argv.find((a) => a.startsWith('--wait='));
  const total = waitArg ? parseInt(waitArg.slice(7), 10) : 25000;

  const ctx = await chromium.launchPersistentContext(profile, {
    headless: false, executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await sleep(4000);

  const started = Date.now();
  let clicked = 0;
  while (Date.now() - started < total) {
    const body = await page.evaluate(() => document.body.innerText || '');
    if (!/security verification|checking your browser|verify you are (a )?human/i.test(body)) break;
    for (const frame of page.frames()) {
      if (frame.url().includes('challenges.cloudflare.com')) {
        try {
          const box = await frame.locator('body').boundingBox();
          if (box) {
            const cx = box.x + 30, cy = box.y + box.height / 2;
            await page.mouse.move(cx, cy);
            await sleep(400);
            await page.mouse.click(cx, cy);
            clicked++;
          }
        } catch (e) {}
      }
    }
    await sleep(2500);
  }
  await page.screenshot({ path: '/tmp/cf-pass.png' });
  const txt = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 700);
  console.log('URL', page.url());
  console.log('CLICKS', clicked);
  console.log('TEXT', txt);
  await ctx.close();
})();
