const { chromium } = require('patchright');
(async () => {
  const c = await chromium.launchPersistentContext('/home/isomux/x-run/profile', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized']
  });
  const p = c.pages()[0] || await c.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0, 160)));
  await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  await p.locator('#jf-input-username_or_email').fill('rowanhexen.x7k2@rowanhexen.com');
  await p.waitForTimeout(1500);
  const b = await p.evaluate(() => {
    const x = document.querySelector('button[type=submit]');
    return { outer: x ? x.outerHTML.slice(0, 300) : null, hasForm: !!(x && x.form), formAction: x && x.form ? x.form.action : null, disabled: x ? x.disabled : null };
  });
  console.log(JSON.stringify({ b, errs: errs.slice(0, 8) }, null, 1));
  await c.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
