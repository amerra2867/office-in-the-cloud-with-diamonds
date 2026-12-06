const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(8000);
    log('URL', p.url());
    const b = await p.evaluate(() => [...document.querySelectorAll('button, a, [role="button"]')].map(e => ({
      t: (e.innerText || '').trim().replace(/\s+/g,' ').slice(0,60), al: (e.getAttribute('aria-label')||'').slice(0,60),
      href: (e.getAttribute('href')||'').slice(0,90), vis: !!(e.offsetWidth||e.offsetHeight)
    })).filter(x => x.vis && (x.t || x.al)));
    console.log(JSON.stringify(b, null, 1).slice(0, 4000));
    await p.screenshot({ path: '/tmp/li-phone-check.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
