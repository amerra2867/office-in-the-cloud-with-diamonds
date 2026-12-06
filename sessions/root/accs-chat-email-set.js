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
    await p.waitForTimeout(9000);
    const info = await p.evaluate(() => {
      function chain(el) {
        const out = [];
        for (let i=0;i<7 && el;i++){ out.push({tag:el.tagName, id:el.id, cls:(el.className||'').toString().slice(0,70), ce:el.isContentEditable, role:el.getAttribute && el.getAttribute('role')}); el = el.parentElement; }
        return out;
      }
      const a = document.elementFromPoint(707, 563);
      const b = document.elementFromPoint(820, 630);
      return {field: chain(a), button: chain(b), activeTag: document.activeElement && document.activeElement.tagName};
    });
    console.log('ELEM_INFO', JSON.stringify(info, null, 1).slice(0,5000));
    // click the field and type
    await p.mouse.click(707, 563);
    await p.waitForTimeout(800);
    const active = await p.evaluate(() => ({tag:document.activeElement.tagName, id:document.activeElement.id, cls:(document.activeElement.className||'').toString().slice(0,80)}));
    console.log('ACTIVE_AFTER_CLICK', JSON.stringify(active));
    await p.keyboard.type('<mailbox>@proton.me', {delay: 20});
    await p.waitForTimeout(600);
    await p.screenshot({ path: '/tmp/accs-chat-email-typed.png' });
    // click button
    await p.mouse.click(820, 630);
    await p.waitForTimeout(5000);
    const txt = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
    console.log('AFTER_EMAIL_TEXT', JSON.stringify(txt).slice(0,1500));
    await p.screenshot({ path: '/tmp/accs-chat-email-set2.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
