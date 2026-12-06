const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
    channel: 'chrome', headless: false, viewport: null,
    proxy: { server: 'http://127.0.0.1:8895' },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' }
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  await p.goto('https://discord.com/channels/1579029561755173059', { waitUntil: 'domcontentloaded' });
  await sleep(15000);
  console.log('URL', p.url());
  const t = await p.evaluate(() => ({
    text: (document.body && document.body.innerText || '').slice(0, 400).replace(/\n/g, ' | '),
    inputs: [...document.querySelectorAll('input')].map(i => ({ type: i.type, name: i.name, ph: i.placeholder })),
    buttons: [...document.querySelectorAll('button')].map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 20)
  }));
  console.log('STATE', JSON.stringify(t).slice(0, 900));
  await p.screenshot({ path: '/home/isomux/dc-state.png' });
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
