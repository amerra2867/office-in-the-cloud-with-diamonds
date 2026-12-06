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
    await p.waitForTimeout(10000);
    const st = await p.evaluate(() => ({
      crisp: !!document.querySelector('#crisp-chatbox'),
      crispApi: typeof window.$crisp,
      crispLoaded: typeof window.CRISP_READY_TRIGGER,
      bodyHas: /Chat with (Support Team|us)/.test(document.body.innerText),
      clients: Array.from(document.querySelectorAll('[class*=crisp], [id*=crisp]')).map(e=>({id:e.id, cls:(e.className||'').toString().slice(0,60), vis:!!(e.offsetWidth||e.offsetHeight)})).slice(0,12)
    }));
    console.log('ST', JSON.stringify(st, null, 1));
    if (!st.crisp) {
      // try clicking launcher-like elements
      const clicked = await p.evaluate(() => {
        const els = Array.from(document.querySelectorAll('div,button,a')).filter(e=>/crisp|chat/i.test((e.id||'')+' '+(e.className||'').toString()) && (e.offsetWidth||e.offsetHeight));
        if (els[0]) { els[0].click(); return els.slice(0,5).map(e=>e.id+'|'+(e.className||'').toString().slice(0,50)); }
        return 'none';
      });
      console.log('CLICKED', JSON.stringify(clicked));
      await p.waitForTimeout(5000);
      const st2 = await p.evaluate(() => ({crisp: !!document.querySelector('#crisp-chatbox'), text: (document.querySelector('#crisp-chatbox')||{}).innerText||''}));
      console.log('ST2', JSON.stringify(st2).slice(0,1000));
    }
    await p.screenshot({ path: '/tmp/accs-chat-orders-state.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
