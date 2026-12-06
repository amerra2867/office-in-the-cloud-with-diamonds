const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/help/linkedin-accounts-how-to-use-delivery-replacement-policy-1', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    const els = await p.evaluate(() => Array.from(document.querySelectorAll('a,button')).map(e => ({tag:e.tagName, t:(e.innerText||'').trim().replace(/\s+/g,' ').slice(0,80), href:e.getAttribute('href')||'', onclick:(e.getAttribute('onclick')||'').slice(0,120), cls:e.className})).filter(x=>/ticket|telegram|support|chat/i.test(x.t+x.href+x.onclick)));
    console.log('TICKET_ELS', JSON.stringify(els, null, 1));
    // also any element with data attributes for ticket
    const dataEls = await p.evaluate(() => Array.from(document.querySelectorAll('[data-ticket],[data-href],[data-chat],[data-open]')).map(e=>({tag:e.tagName, t:(e.innerText||'').trim().slice(0,60), attrs:Array.from(e.attributes).map(a=>a.name+'='+a.value).join(' ').slice(0,200)})).slice(0,20));
    console.log('DATA_ELS', JSON.stringify(dataEls, null, 1));
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
