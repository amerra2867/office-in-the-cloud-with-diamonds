// Sniff the email-settings data call for a verified flag (read-only).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  const hits = [];
  p.on('response', async r => {
    const u = r.url();
    if (/voyager|graphql|email/i.test(u) && /linkedin/.test(u)) {
      try { const b = await r.text(); if (/hotmail|verified|emailAddress/i.test(b)) hits.push({ url: u.slice(0, 160), status: r.status(), body: b.slice(0, 1200) }); } catch (e) {}
    }
  });
  try {
    await p.goto('https://www.linkedin.com/mypreferences/d/manage-email-addresses', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(12000);
    log('HITS', JSON.stringify(hits.slice(0, 6)).slice(0, 3500));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
})();
