const { chromium } = require('patchright');
(async () => {
  const c = await chromium.launchPersistentContext('/home/isomux/x-run/profile', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized']
  });
  const p = c.pages()[0] || await c.newPage();
  const net = [];
  p.on('response', async r => {
    const u = r.url();
    if (/onboarding|signup|flow|accounts|verify/i.test(u) && !/\.(js|css|png|svg|woff)/.test(u)) {
      let body = '';
      try { body = (await r.text()).slice(0, 200); } catch {}
      net.push({ s: r.status(), u: u.slice(0, 140), b: body.replace(/\s+/g, ' ') });
    }
  });
  await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  await p.locator('#jf-input-username_or_email').fill('rowanhexen.x7k2@rowanhexen.com');
  await p.waitForTimeout(1500);
  await p.getByRole('button', { name: /^Continue$/i }).first().click({ force: true });
  await p.waitForTimeout(12000);
  const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 400));
  console.log('URL', p.url());
  console.log('TEXT', t);
  console.log('NET', JSON.stringify(net.slice(-12), null, 1));
  await c.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
