// Inspect the Microsoft "Help protect your account" interrupt: dump clickable elements,
// then try the ru= return URL to see if auth is already complete.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const RU = 'https://login.live.com/login.srf?id=292841&opid=FAF9633FFC708ECC&opidt=1796505891';
const ENTRY = 'https://login.live.com/login.srf?wa=wsignin1.0&wreply=https%3A%2F%2Foutlook.live.com%2Fowa%2F';
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-li-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(25000);
  try {
    await p.goto(ENTRY, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('URL0', p.url());
    let t = await txt(p);
    log('TEXT0', t.slice(0, 300));
    const dump = await p.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(s)].map(e => ({ tag: e.tagName, text: (e.innerText || '').trim().slice(0, 60), id: e.id, href: e.href || '', aria: e.getAttribute('aria-label') || '' }));
      return { buttons: q('button, [role=button]'), links: q('a'), inputs: q('input') };
    });
    log('DUMP', JSON.stringify(dump).slice(0, 2500));
    await p.screenshot({ path: '/tmp/ol-interrupt.png' });
    await p.goto(RU, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(e => log('RU_ERR', e.message));
    await p.waitForTimeout(8000);
    log('URL_RU', p.url());
    log('TEXT_RU', (await txt(p)).slice(0, 400));
    await p.screenshot({ path: '/tmp/ol-ru.png' });
    if (/outlook\.live\.com\/mail/.test(p.url())) {
      await p.waitForTimeout(6000);
      log('IN_MAIL_RU');
      await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(9000);
      log('INBOX_TEXT', (await txt(p)).slice(0, 800));
      await p.screenshot({ path: '/tmp/ol-inbox2.png' });
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
