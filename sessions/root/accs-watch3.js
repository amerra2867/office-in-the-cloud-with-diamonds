// Watch AccsZone support chat + order list for the #379835 replacement.
// One persistent context; logs only changes; runs up to ~55 min.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const KNOWN_TAIL = 'Thank you for your patience.';
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  let lastChat = '', lastRows = '', lastShot = 0;
  const ensureChat = async () => {
    if (await p.locator('#crisp-chatbox').count()) return true;
    const launcher = p.locator('.crisp-client, [aria-label*="chat" i]').first();
    if (await launcher.count()) { await launcher.click().catch(() => {}); await p.waitForTimeout(4000); }
    return !!(await p.locator('#crisp-chatbox').count());
  };
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(9000);
    log('START chat=' + await ensureChat());
    for (let i = 0; i < 75; i++) {
      try {
        if (!(await p.locator('#crisp-chatbox').count())) await ensureChat();
        const chat = await p.evaluate(() => (document.querySelector('#crisp-chatbox') || {}).innerText || '');
        if (chat && chat !== lastChat) {
          lastChat = chat;
          log('CHAT_CHANGED');
          console.log(JSON.stringify(chat.slice(-3500)));
          await p.screenshot({ path: `/tmp/accs-w3-chat-${i}.png` });
          if (!chat.includes(KNOWN_TAIL) && /Amelia|Support Team/i.test(chat)) {
            log('VENDOR_NEW_MESSAGE');
          }
          if (/replacement|new account|replaced|fresh account|sent you|check your order/i.test(chat)) {
            log('REPLACEMENT_KEYWORD');
          }
        }
        const rows = await p.evaluate(() =>
          Array.from(document.querySelectorAll('td.sp-listing-id')).map(e => e.textContent.trim()).join(','));
        if (rows && rows !== lastRows) {
          lastRows = rows;
          log('ORDERS', rows);
          const detail = await p.evaluate(() => {
            const trs = Array.from(document.querySelectorAll('tr')).filter(r => /#\d{6}/.test(r.innerText));
            return trs.map(r => r.innerText.replace(/\s+/g, ' ').slice(0, 220));
          });
          console.log(JSON.stringify(detail));
          await p.screenshot({ path: `/tmp/accs-w3-orders-${i}.png` });
          const ids = rows.split(',');
          if (ids.length > 4) log('NEW_ORDER_ROWS', ids.length);
        }
      } catch (e) { log('ITER_ERR', e.message); }
      await p.waitForTimeout(45000);
    }
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
