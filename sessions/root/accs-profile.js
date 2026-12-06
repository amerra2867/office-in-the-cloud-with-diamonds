const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/profile', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    console.log('URL', p.url());
    const txt = await p.evaluate(() => document.body.innerText);
    const i = txt.indexOf('My profile');
    console.log('PROFILE', txt.slice(i, i+1500).replace(/\n{2,}/g, ' | '));
    const vals = await p.evaluate(() => Array.from(document.querySelectorAll('input')).map(e=>({type:e.type,name:e.name,val:e.value,ph:e.placeholder})).filter(x=>x.val||x.ph));
    console.log('INPUTS', JSON.stringify(vals));
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
