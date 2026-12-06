const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const SHOT = '/home/isomux/identity-shots/2026-12-06-li-phone-gate.png';
const MSG = "Order #379835 - 24-hour replacement claim. The delivered account cannot be used: LinkedIn login now requires a phone security check ('Quick security check'), and the included mailbox is locked behind Microsoft's own recovery gate so we cannot receive codes. Requesting the 24-hour first-login replacement. No credentials were changed by us. Order #379835, product #2721, delivered Dec 5 2026 20:35.";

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
      const tr = cell && cell.closest('tr');
      return tr ? Array.from(tr.querySelectorAll('button')).find(e => /details/i.test(e.innerText||'')) : null;
    });
    if (!h.asElement()) throw new Error('order row not found');
    await h.asElement().click();
    await p.waitForTimeout(6000);
    console.log('ORDER_URL', p.url());
    // wait for crisp
    await p.waitForSelector('#crisp-chatbox', { timeout: 20000 }).catch(()=>{});
    // set email if asked
    const emailInput = p.locator('#crisp-chatbox #identity_email');
    if (await emailInput.count()) {
      await emailInput.fill('<mailbox>@proton.me');
      await p.locator('#crisp-chatbox button', { hasText: 'Set my email' }).first().click();
      await p.waitForTimeout(5000);
      console.log('EMAIL_SET', 'ok');
    } else console.log('EMAIL_SET', 'not_asked');
    const chatTextEarly = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
    console.log('CHAT_TEXT_EARLY', JSON.stringify(chatTextEarly).slice(0,800));

    // attach screenshot if the attach input is in the chat
    const fileInput = p.locator('#crisp-chatbox input[type="file"]');
    console.log('CHAT_FILE_INPUT', await fileInput.count());
    if (await fileInput.count()) {
      await fileInput.setInputFiles(SHOT);
      await p.waitForTimeout(4000);
      await p.screenshot({ path: '/tmp/accs-chat-attached.png' });
    }
    // compose
    const box = p.locator('#crisp-chatbox textarea').first();
    await box.click();
    await box.fill(MSG);
    await p.waitForTimeout(1200);
    await p.screenshot({ path: '/tmp/accs-chat-typed.png' });
    await box.press('Enter');
    await p.waitForTimeout(6000);
    const afterSend = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
    console.log('AFTER_SEND_TEXT', JSON.stringify(afterSend).slice(0,2000));
    await p.screenshot({ path: '/tmp/accs-chat-sent.png' });

    for (let i = 0; i < 10; i++) {
      await p.waitForTimeout(18000);
      const chat = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
      console.log(`T=${(i+1)*18}s`, JSON.stringify(chat).slice(0,3000));
    }
    await p.screenshot({ path: '/tmp/accs-chat-final.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
