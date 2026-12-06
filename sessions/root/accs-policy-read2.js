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
    await p.waitForTimeout(5000);
    // all hrefs
    const hrefs = await p.evaluate(() => Array.from(new Set(Array.from(document.querySelectorAll('a[href]')).map(a=>a.href))).filter(h=>/help|article|blog|policy|faq/i.test(h)));
    console.log('HELP_HREFS', JSON.stringify(hrefs).slice(0,3000));
    // find card whose text includes LinkedIn Accounts — How to Use and get its closest clickable
    const cardHtml = await p.evaluate(() => {
      const el = Array.from(document.querySelectorAll('*')).find(e => e.children.length===0 && /LinkedIn Accounts . How to Use/i.test(e.textContent||''));
      if (!el) return 'NOT_FOUND';
      let n = el; for (let i=0;i<6 && n;i++){ n = n.parentElement; }
      return (el.closest('a')||el.closest('[data-href]')||el.closest('article')||el.parentElement.parentElement).outerHTML.slice(0,1200);
    });
    console.log('LINKEDIN_CARD_HTML', cardHtml);
    // click the linkedin article card text
    const card = p.getByText(/LinkedIn Accounts . How to Use, Delivery/i).first();
    if (await card.count()) {
      await card.click();
      await p.waitForTimeout(5000);
      console.log('AFTER_CLICK_URL', p.url());
      const t = await p.evaluate(()=>document.body.innerText);
      console.log('BODY_START');
      console.log(t.slice(0,7000));
      console.log('BODY_END');
    } else console.log('CARD_TEXT_NOT_FOUND');
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
