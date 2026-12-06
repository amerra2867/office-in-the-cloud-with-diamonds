const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(4000);
    // find the Details element belonging to row 379835
    const h = await p.evaluateHandle(() => {
      const cell = Array.from(document.querySelectorAll('td.sp-listing-id')).find(e => (e.textContent||'').trim() === '#379835');
      if (!cell) return null;
      const tr = cell.closest('tr');
      const els = Array.from(tr.querySelectorAll('a,button'));
      return els.find(e => /details/i.test(e.innerText||'')) || null;
    });
    const el = h.asElement();
    if (el) {
      const tag = await el.evaluate(e => ({tag:e.tagName, href:e.href||'', html:e.outerHTML.slice(0,400)}));
      console.log('DETAILS_EL', JSON.stringify(tag));
      await el.click();
      await p.waitForTimeout(5000);
      console.log('AFTER_URL', p.url());
      let txt = await p.evaluate(() => document.body.innerText);
      console.log('MODAL_TEXT_START');
      console.log(txt.slice(0, 5000));
      console.log('MODAL_TEXT_END');
      const acts = await p.evaluate(() => Array.from(document.querySelectorAll('a,button')).map(e => ({t:(e.innerText||'').trim().slice(0,80), href:e.href||''})).filter(x=>x.t && /support|claim|replace|refund|warrant|ticket|help|chat|download|re-download|report|problem/i.test(x.t+x.href)));
      console.log('SUPPORT_ACTIONS', JSON.stringify(acts).slice(0,4000));
      await p.screenshot({ path: '/tmp/accs-order-modal.png', fullPage: true });
    } else console.log('NO_DETAILS_EL');
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
