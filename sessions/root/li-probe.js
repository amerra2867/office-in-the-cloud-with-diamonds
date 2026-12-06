// Probe: which profile is logged in + current profile state (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');

(async () => {
  const dir = process.argv[2] || '/home/isomux/.linkedin-profile';
  const tag = process.argv[3] || 'li';
  const ctx = await chromium.launchPersistentContext(dir, {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    log('TEXT', (await txt(p)).slice(0, 500));
    await p.screenshot({ path: `/tmp/${tag}-feed.png` });
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'), 'li_at_len', (c.find(x => x.name === 'li_at') || {}).value?.length || 0);
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
