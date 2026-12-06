const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-accszone', {
    headless: false, channel: 'chrome', viewport: null,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  try {
    await p.goto('https://accszone.com/user/order_details', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(8000);
    const state = await p.evaluate(() => {
      const root = document.querySelector('#crisp-chatbox');
      const btns = Array.from(document.querySelectorAll('a,button')).map(e=>({t:(e.innerText||'').trim().replace(/\s+/g,' ').slice(0,50), vis:!!(e.offsetWidth||e.offsetHeight)})).filter(x=>/chat|messages|support/i.test(x.t));
      return { crisp: !!root, crispText: root ? root.innerText.slice(0,1200) : '', btns };
    });
    console.log('STATE', JSON.stringify(state, null, 1));
    console.log('URL', p.url());
    await p.screenshot({ path: '/tmp/accs-chat-state.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
