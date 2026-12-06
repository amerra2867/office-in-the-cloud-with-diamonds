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
    const out = await p.evaluate(() => {
      const all = Array.from(document.querySelectorAll('input,textarea,button'));
      return all.map(e => {
        const r = e.getBoundingClientRect();
        return {tag:e.tagName, type:e.type||'', id:e.id||'', name:e.name||'', ph:e.placeholder||'', txt:(e.innerText||'').trim().slice(0,40), x:Math.round(r.x), y:Math.round(r.y), w:Math.round(r.width), h:Math.round(r.height)};
      }).filter(x => x.w>0 && x.h>0);
    });
    console.log('VISIBLE_CONTROLS', JSON.stringify(out, null, 1));
    const txt = await p.evaluate(() => (document.querySelector('#crisp-chatbox')||{}).innerText || '');
    console.log('CRISP_TEXT', JSON.stringify(txt));
    await p.screenshot({ path: '/tmp/accs-chat-visible.png' });
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
