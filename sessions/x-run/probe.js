const { chromium } = require('patchright');
(async () => {
  const c = await chromium.launchPersistentContext('/home/isomux/x-run/profile', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized']
  });
  const p = c.pages()[0] || await c.newPage();
  await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  const info = await p.evaluate(() => {
    const inputs = [...document.querySelectorAll('input')].map(e => {
      const r = e.getBoundingClientRect();
      return { id: e.id, name: e.name, type: e.type, ph: e.placeholder, vis: r.width > 0 && r.height > 0, val: e.value };
    });
    const buttons = [...document.querySelectorAll('button, [role=button]')].map(e => {
      const r = e.getBoundingClientRect();
      return { t: (e.innerText || '').trim().slice(0, 40), vis: r.width > 0 && r.height > 0 };
    }).filter(x => x.vis && x.t);
    return { url: location.href, inputs, buttons: buttons.slice(0, 15), text: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 300) };
  });
  console.log(JSON.stringify(info, null, 1));
  await c.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
