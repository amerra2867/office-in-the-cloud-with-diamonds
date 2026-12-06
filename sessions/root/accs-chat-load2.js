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
    await p.waitForTimeout(7000);
    const dump = await p.evaluate(() => {
      const root = document.querySelector('#crisp-chatbox');
      if (!root) return {root:false};
      const items = Array.from(root.querySelectorAll('button,a,[role=button]')).map(e=>({t:(e.innerText||'').trim().replace(/\s+/g,' ').slice(0,60), cls:e.className.slice(0,80), vis:!!(e.offsetWidth||e.offsetHeight)})).filter(x=>x.t);
      return {root:true, text: root.innerText.slice(0,1500), items, html: root.innerHTML.slice(0,600)};
    });
    console.log('DUMP', JSON.stringify(dump, null, 1).slice(0,6000));
    await p.screenshot({ path: '/tmp/accs-chat-load2.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
