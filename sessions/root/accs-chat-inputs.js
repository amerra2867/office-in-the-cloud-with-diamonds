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
    await p.waitForTimeout(7000);
    const inputs = await p.evaluate(() => Array.from(document.querySelectorAll('#crisp-chatbox input, #crisp-chatbox textarea, #crisp-chatbox button')).map(e=>({
      tag:e.tagName, type:e.type||'', name:e.name||'', id:e.id||'', ph:e.placeholder||'', cls:(e.className||'').slice(0,70), vis:!!(e.offsetWidth||e.offsetHeight), txt:(e.innerText||'').slice(0,40)
    })));
    console.log('CRISP_INPUTS', JSON.stringify(inputs, null, 1));
    // dump the email prompt container html
    const html = await p.evaluate(() => {
      const t = Array.from(document.querySelectorAll('#crisp-chatbox *')).find(e=>e.children.length===0 && /Enter your email to know/i.test(e.textContent||''));
      return t ? t.closest('div[class]').parentElement.parentElement.outerHTML.slice(0,3000) : 'NO_PROMPT';
    });
    console.log('PROMPT_HTML', html);
  } catch (e) { console.log('ERR', e.message); }
  await ctx.close();
})();
