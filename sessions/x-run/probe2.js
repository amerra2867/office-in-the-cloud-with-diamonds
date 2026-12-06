const { chromium } = require('patchright');
(async () => {
  const c = await chromium.launchPersistentContext('/home/isomux/x-run/profile', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized']
  });
  const p = c.pages()[0] || await c.newPage();
  await p.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(9000);
  await p.locator('#jf-input-username_or_email').fill('rowanhexen.x7k2@rowanhexen.com');
  await p.waitForTimeout(2000);
  const info = await p.evaluate(() => {
    const nodes = [...document.querySelectorAll('button,[role=button],input[type=submit],div[tabindex]')].map(e => {
      const r = e.getBoundingClientRect();
      return { tag: e.tagName, role: e.getAttribute('role'), type: e.type, t: (e.innerText || e.value || '').trim().slice(0, 40), vis: r.width > 0 && r.height > 0, dis: e.disabled || e.getAttribute('aria-disabled') };
    }).filter(x => x.vis && x.t);
    return { url: location.href, nodes: nodes.slice(0, 20), text: document.body.innerText.replace(/\n+/g, ' | ').slice(0, 200) };
  });
  console.log(JSON.stringify(info, null, 1));
  await c.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
