const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    for (const u of ['https://accszone.com/user/orders/379835','https://accszone.com/user/orders/order/379835','https://accszone.com/order/379835']) {
      const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 40000 }).catch(()=>null);
      await p.waitForTimeout(2500);
      const t = (await p.evaluate(() => document.body.innerText));
      const ok = !/OOPS|404|not found/i.test(t.slice(0,200));
      console.log('TRY', u, r && r.status(), 'ok', ok, 'url', p.url());
      if (ok && /linkedin|email|password|@/i.test(t) && !/My orders/i.test(t.slice(0,400))) {
        console.log('DETAIL', t.replace(/\n/g,' | ').slice(0,2500)); break;
      }
    }
    // also inspect row buttons
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    const btns = await p.evaluate(() => [...document.querySelectorAll('a,button')].map(b=>({t:(b.innerText||'').trim(),h:b.getAttribute('href')||''})).filter(x=>/view|download|open|order/i.test(x.t+' '+x.h)).slice(0,30));
    console.log('BTNS', JSON.stringify(btns));
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
