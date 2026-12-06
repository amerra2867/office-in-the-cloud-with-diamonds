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
    await p.waitForTimeout(9000);
    const root = p.locator('#crisp-chatbox');
    if (!(await root.count())) throw new Error('crisp absent');

    // if email prompt, set it
    if (await p.getByText('Enter your email to know when we reply').count()) {
      await p.locator('#crisp-chatbox input.cc-1eie4').fill('<mailbox>@proton.me');
      await p.getByText('Set my email', { exact: true }).click();
      await p.waitForTimeout(4000);
      console.log('EMAIL_SET', 'yes');
    } else console.log('EMAIL_SET', 'already');

    // attach screenshot
    const file = p.locator('#crisp-chatbox input[type="file"]');
    console.log('FILE_INPUT', await file.count());
    if (await file.count()) {
      await file.setInputFiles(SHOT);
      await p.waitForTimeout(5000);
      const t = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
      console.log('AFTER_ATTACH_TEXT', JSON.stringify(t).slice(0,1200));
      await p.screenshot({ path: '/tmp/accs-chat-attached.png' });
    }

    const box = p.locator('#crisp-chatbox textarea').first();
    await box.click();
    await box.fill(MSG);
    await p.waitForTimeout(1000);
    await p.screenshot({ path: '/tmp/accs-chat-typed-msg.png' });
    await box.press('Enter');
    await p.waitForTimeout(6000);
    console.log('AFTER_SEND', JSON.stringify(await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '')).slice(0,2500));
    await p.screenshot({ path: '/tmp/accs-chat-sent2.png' });

    for (let i=0;i<9;i++) {
      await p.waitForTimeout(20000);
      const t = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
      console.log(`T=${(i+1)*20}`, JSON.stringify(t).slice(0,3000));
      await p.screenshot({ path: `/tmp/accs-chat-poll-${i}.png` });
    }
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
