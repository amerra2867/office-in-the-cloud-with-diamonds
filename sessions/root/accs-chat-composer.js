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
    const st = await p.evaluate(() => {
      const root = document.querySelector('#crisp-chatbox');
      if (!root) return {root:false};
      const cands = Array.from(root.querySelectorAll('textarea,[contenteditable="true"],[role="textbox"],input[type="file"]')).map(e=>({tag:e.tagName, ce:e.isContentEditable, ph:e.placeholder||e.getAttribute('aria-label')||'', cls:(e.className||'').toString().slice(0,60), vis:!!(e.offsetWidth||e.offsetHeight)}));
      const btns = Array.from(root.querySelectorAll('button')).map(e=>({t:(e.innerText||'').trim().slice(0,30), aria:e.getAttribute('aria-label')||'', cls:(e.className||'').toString().slice(0,50), vis:!!(e.offsetWidth||e.offsetHeight)})).filter(x=>x.vis);
      return {root:true, text:root.innerText.slice(0,400), cands, btns};
    });
    console.log('ST', JSON.stringify(st, null, 1).slice(0,6000));
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
