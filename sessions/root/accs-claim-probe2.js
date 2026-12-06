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
    // find row containing #379835
    const info = await p.evaluate(() => {
      const all = Array.from(document.querySelectorAll('*'));
      const hit = all.filter(e => e.children.length === 0 && (e.textContent||'').includes('#379835'));
      return hit.map(e => ({tag:e.tagName, cls:e.className, html:e.outerHTML.slice(0,300)}));
    });
    console.log('HITS', JSON.stringify(info).slice(0, 1500));
    // click the row
    const rowHandle = await p.evaluateHandle(() => {
      const all = Array.from(document.querySelectorAll('*'));
      const cell = all.find(e => e.children.length === 0 && (e.textContent||'').trim() === '#379835');
      return cell ? cell.closest('tr') || cell.closest('a') || cell : null;
    });
    if (rowHandle) {
      await rowHandle.click();
      await p.waitForTimeout(5000);
      console.log('AFTER_CLICK_URL', p.url());
      const txt = await p.evaluate(() => document.body.innerText);
      console.log('AFTER_CLICK_TEXT_START');
      console.log(txt.slice(0, 6000));
      console.log('AFTER_CLICK_TEXT_END');
      const links = await p.evaluate(() => Array.from(document.querySelectorAll('a,button')).map(e => ({t:(e.innerText||'').trim().slice(0,80), href:e.href||''})).filter(x=>x.t && /support|claim|replace|refund|warrant|ticket|order|help|chat/i.test(x.t+x.href)));
      console.log('ACTION_ELEMENTS', JSON.stringify(links).slice(0, 4000));
      await p.screenshot({ path: '/tmp/accs-order-detail2.png', fullPage: true });
    } else console.log('NO_ROW_HANDLE');
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
