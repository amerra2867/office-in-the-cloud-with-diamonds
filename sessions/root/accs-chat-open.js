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
    const h = await p.evaluateHandle(() => {
      const cell = Array.from(document.querySelectorAll('td.sp-listing-id')).find(e => (e.textContent||'').trim() === '#379835');
      const tr = cell.closest('tr');
      return Array.from(tr.querySelectorAll('button')).find(e => /details/i.test(e.innerText||''));
    });
    await h.asElement().click();
    await p.waitForTimeout(5000);
    console.log('ORDER_URL', p.url());
    // click chat with support team
    const chatBtn = p.getByText(/Chat with Support Team|Chat with us/i).first();
    console.log('CHAT_BTN_COUNT', await p.getByText(/Chat with Support Team|Chat with us/i).count());
    if (await chatBtn.count()) {
      await chatBtn.click();
      await p.waitForTimeout(6000);
    }
    console.log('URL_AFTER_CHAT', p.url());
    const frames = p.frames().map(f=>({url:f.url(), name:f.name()}));
    console.log('FRAMES', JSON.stringify(frames));
    const texts = await p.evaluate(() => Array.from(document.querySelectorAll('div,section,form')).filter(e=>/chat|support|message/i.test(e.className+' '+(e.id||''))).slice(0,10).map(e=>({cls:e.className, id:e.id, txt:(e.innerText||'').slice(0,300)})));
    console.log('CHAT_NODES', JSON.stringify(texts).slice(0,3000));
    const inputs = await p.evaluate(() => Array.from(document.querySelectorAll('input,textarea')).map(e=>({tag:e.tagName,type:e.type,ph:e.placeholder||'',name:e.name||'',id:e.id||'',vis:!!(e.offsetWidth||e.offsetHeight)})));
    console.log('INPUTS', JSON.stringify(inputs));
    await p.screenshot({ path: '/tmp/accs-chat-open.png', fullPage: false });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
