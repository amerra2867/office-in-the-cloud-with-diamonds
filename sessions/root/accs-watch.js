// Poll AccsZone: orders list, order 379835 accounts, Crisp chat transcript.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(7000);
    const rows = await p.evaluate(() => Array.from(document.querySelectorAll('tr')).map(tr => {
      const id = tr.querySelector('td.sp-listing-id');
      if (!id) return null;
      return {id: id.textContent.trim(), text: tr.innerText.replace(/\n+/g,' | ').slice(0,180)};
    }).filter(Boolean));
    log('ROWS', JSON.stringify(rows));
    // open 379835 detail
    const h = await p.evaluateHandle(() => {
      const cell = Array.from(document.querySelectorAll('td.sp-listing-id')).find(e => (e.textContent||'').trim() === '#379835');
      const tr = cell && cell.closest('tr');
      return tr ? Array.from(tr.querySelectorAll('button')).find(e => /details/i.test(e.innerText||'')) : null;
    });
    if (h.asElement()) {
      await h.asElement().click();
      await p.waitForTimeout(5000);
      const detail = await p.evaluate(() => {
        const t = document.body.innerText;
        const i = t.indexOf('Accounts');
        return t.slice(Math.max(0,i-200), i+900).replace(/\n{2,}/g,' | ');
      });
      log('DETAIL', JSON.stringify(detail));
      const vals = await p.evaluate(() => Array.from(document.querySelectorAll('input')).map(e=>e.value).filter(v=>v && v.length>3).slice(0,15));
      log('VALUES', JSON.stringify(vals));
    } else log('NO_DETAIL_BTN');
    const chat = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
    log('CHAT', JSON.stringify(chat.slice(-1500)));
    await p.screenshot({ path: '/tmp/accs-watch.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close();
  log('DONE');
})();
