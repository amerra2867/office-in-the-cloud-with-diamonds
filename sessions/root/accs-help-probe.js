const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    for (const url of ['https://accszone.com/user/help']) {
      await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForTimeout(5000);
      console.log('URL', p.url());
      const txt = await p.evaluate(() => document.body.innerText);
      // strip nav noise: take from "Help" heading onwards
      console.log('HELP_TEXT_START');
      console.log(txt.slice(0, 6000));
      console.log('HELP_TEXT_END');
      const els = await p.evaluate(() => Array.from(document.querySelectorAll('a,button,form')).map(e => ({tag:e.tagName,t:(e.innerText||'').trim().slice(0,80),href:e.href||'',action:e.action||''})).filter(x=>x.t||x.action));
      console.log('HELP_ELS', JSON.stringify(els).slice(0,5000));
      await p.screenshot({ path: '/tmp/accs-help.png', fullPage: true });
    }
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
