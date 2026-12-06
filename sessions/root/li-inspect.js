const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-linkedin-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(5000);
  console.log('URL', p.url());
  const inputs = await p.evaluate(() => [...document.querySelectorAll('input')].map((i,n)=>({n,t:i.type,id:i.id,name:i.name,ph:i.placeholder,aria:i.getAttribute('aria-label')})));
  console.log('INPUTS', JSON.stringify(inputs));
  const btns = await p.evaluate(() => [...document.querySelectorAll('button')].map(b=>({t:(b.innerText||'').trim().slice(0,40),type:b.type,aria:b.getAttribute('aria-label')})).slice(0,10));
  console.log('BTNS', JSON.stringify(btns));
  const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
  console.log('TEXT', txt.slice(0,600));
  await p.screenshot({ path: '/tmp/li-login-page.png' });
  await ctx.close();
})();
