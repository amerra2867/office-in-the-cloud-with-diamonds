// Background watcher: keep one AccsZone session open, log chat changes + new/replaced orders.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  let lastChat = '', lastRows = '';
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(9000);
    // make sure chat is open
    const open = await p.evaluate(() => !!document.querySelector('#crisp-chatbox'));
    if (!open) {
      const launcher = p.locator('.crisp-client, [aria-label*="chat" i]').first();
      if (await launcher.count()) await launcher.click().catch(()=>{});
      await p.waitForTimeout(4000);
    }
    log('START', 'chat=' + await p.evaluate(() => !!document.querySelector('#crisp-chatbox')));
    for (let i = 0; i < 90; i++) {
      const chat = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
      if (chat !== lastChat) {
        lastChat = chat;
        log('CHAT_CHANGED');
        console.log(JSON.stringify(chat.slice(-2500)));
        await p.screenshot({ path: `/tmp/accs-watch-chat-${i}.png` });
      }
      if (i % 4 === 0) {
        const rows = await p.evaluate(() => Array.from(document.querySelectorAll('td.sp-listing-id')).map(e => e.textContent.trim()).join(','));
        if (rows !== lastRows) {
          lastRows = rows;
          log('ORDERS', rows);
          const body = await p.evaluate(() => document.body.innerText);
          const i2 = body.indexOf('Orders');
          console.log(JSON.stringify(body.slice(i2, i2+900).replace(/\n{2,}/g,' | ')));
        }
      }
      await p.waitForTimeout(30000);
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
