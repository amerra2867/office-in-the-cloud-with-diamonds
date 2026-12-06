const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString(), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-devto', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  await page.goto('https://dev.to/enter?state=new-user', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {}),
    page.click('text=Sign up with Twitter (X)'),
  ]);
  await page.waitForTimeout(5000);
  log('URL', page.url());
  const html = await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button,input[type=submit],a')]
      .map(e => ({ tag: e.tagName, id: e.id, cls: (e.className||'').toString().slice(0,40), txt: (e.textContent||e.value||'').trim().slice(0,30), vis: !!(e.offsetWidth||e.offsetHeight) }))
      .filter(b => b.txt);
    return btns;
  });
  log('BTNS', JSON.stringify(html).slice(0, 1200));
  // click via JS the authorize control
  const clicked = await page.evaluate(() => {
    const cands = [...document.querySelectorAll('button,input[type=submit],a')];
    const b = cands.find(e => /authorize/i.test((e.textContent||e.value||'')) && /submit|authorize/i.test((e.id||'') + ' ' + (e.className||'')) ) ||
              cands.find(e => (e.value||'') === 'Authorize' || /^Authorize$/i.test((e.textContent||'').trim()));
    if (b) { b.click(); return b.id || b.className || b.tagName; }
    const f = document.querySelector('form');
    if (f) { f.submit(); return 'form-submit'; }
    return null;
  });
  log('CLICKED', clicked);
  await page.waitForTimeout(10000);
  log('FINAL_URL', page.url());
  log('FINAL_TEXT', (await page.evaluate(() => document.body.innerText || '')).replace(/\s+/g, ' ').slice(0, 500));
  await page.screenshot({ path: '/home/isomux/earning/devto-x11.png', fullPage: true });
  await ctx.close();
})().catch(e => { log('ERR', e.message); process.exit(1); });
