// Inspect profile page editable surface (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/in/dario-paul-3870a5451/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    const info = await p.evaluate(() => {
      const out = { buttons: [], links: [], headings: [] };
      document.querySelectorAll('button, a[role="button"]').forEach(b => {
        const label = b.getAttribute('aria-label') || b.innerText.trim().replace(/\s+/g, ' ');
        if (label && label.length < 120 && /edit|add|photo|background|pen|pencil|profile/i.test(label)) {
          out.buttons.push({ label, cls: (b.className || '').toString().slice(0, 60) });
        }
      });
      document.querySelectorAll('a[href*="edit"], a[href*="details"]').forEach(a => out.links.push({ href: a.getAttribute('href'), text: a.innerText.trim().slice(0, 60) }));
      document.querySelectorAll('h1,h2,h3').forEach(h => out.headings.push(h.innerText.trim().slice(0, 80)));
      return out;
    });
    log('BUTTONS', JSON.stringify(info.buttons, null, 1));
    log('LINKS', JSON.stringify(info.links.slice(0, 20), null, 1));
    log('HEADINGS', JSON.stringify(info.headings.slice(0, 20)));
    log('BODY', (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 1600));
    await p.screenshot({ path: '/tmp/li-profile-view.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
