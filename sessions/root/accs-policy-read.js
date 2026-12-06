const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/help', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    const links = await p.evaluate(() => Array.from(document.querySelectorAll('a')).map(a=>({t:(a.innerText||'').trim().replace(/\s+/g,' ').slice(0,90), href:a.href})).filter(x=>/linkedin|after-sale|contact accszone|replacement|support/i.test(x.t)));
    console.log('ARTICLE_LINKS', JSON.stringify(links, null, 0));
    // open linkedin policy article
    const target = links.find(x=>/linkedin/i.test(x.t));
    if (target) {
      await p.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await p.waitForTimeout(4000);
      console.log('ARTICLE_URL', p.url());
      const txt = await p.evaluate(() => {
        const main = document.querySelector('article, .sp-article, main') || document.body;
        return main.innerText;
      });
      console.log('ARTICLE_TEXT_START');
      console.log(txt.slice(0, 9000));
      console.log('ARTICLE_TEXT_END');
    }
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
