// Verify the Reaper mailbox session and list recent mail (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-hotmail', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://outlook.live.com/mail/0/inbox', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(15000);
    log('URL', p.url());
    log('TITLE', await p.title());
    const rows = await p.evaluate(() => [...document.querySelectorAll('[role=option], [role=listitem], .fui-DataGridRow')].slice(0, 12).map(e => (e.innerText || '').replace(/\n+/g, ' | ').slice(0, 160)));
    log('ROWS', JSON.stringify(rows));
    const who = await p.evaluate(() => {
      const el = [...document.querySelectorAll('[aria-label]')].find(e => /@/.test(e.getAttribute('aria-label') || ''));
      return el ? el.getAttribute('aria-label') : '';
    });
    log('WHO', who);
    await p.screenshot({ path: '/tmp/reaper-inbox.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
