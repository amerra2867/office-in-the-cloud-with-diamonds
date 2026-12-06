const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.on('console', m => { if (m.type() === 'error') console.log('CONSOLE_ERR', m.text().slice(0,200)); });
  p.on('requestfailed', r => { if (/crisp|chat/i.test(r.url())) console.log('REQ_FAIL', r.url().slice(0,160), r.failure() && r.failure().errorText); });
  try {
    await p.goto('https://accszone.com/user/orders', { waitUntil: 'domcontentloaded', timeout: 60000 });
    for (let i=0;i<6;i++) {
      await p.waitForTimeout(5000);
      const s = await p.evaluate(() => ({crisp: !!document.querySelector('#crisp-chatbox'), scripts: Array.from(document.querySelectorAll('script[src]')).map(x=>x.src).filter(s=>/crisp|chat|support/i.test(s)), w: typeof window.$crisp}));
      console.log(`T${(i+1)*5}`, JSON.stringify(s));
      if (s.crisp) break;
    }
    const body = await p.evaluate(() => document.body.innerText);
    console.log('HAS_CHAT_TEXT', /Chat with Support Team/.test(body));
    const idx = body.indexOf('Chat with Support');
    console.log('SNIP', JSON.stringify(body.slice(Math.max(0,idx-100), idx+200)));
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
