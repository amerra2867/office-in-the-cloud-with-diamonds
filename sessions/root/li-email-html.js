// Search the email-settings HTML/embedded JSON for the verification flag on the primary email.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/mypreferences/d/manage-email-addresses', { waitUntil: 'networkidle', timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(6000);
    const out = await p.evaluate(() => {
      const html = document.documentElement.outerHTML;
      const res = [];
      let i = -1;
      while ((i = html.indexOf('DarioPaul564', i + 1)) !== -1 && res.length < 6) res.push(html.slice(Math.max(0, i - 350), i + 350).replace(/\s+/g, ' '));
      // also look for verified flags near email fields
      const flags = [];
      for (const m of html.matchAll(/"verified"\s*:\s*(true|false)/g)) flags.push(m[0] + ' @' + m.index);
      for (const m of html.matchAll(/"emailVerified"\s*:\s*(true|false)/g)) flags.push(m[0] + ' @' + m.index);
      return { contexts: res, flags: flags.slice(0, 10) };
    });
    log('CTX', JSON.stringify(out.contexts).slice(0, 3000));
    log('FLAGS', JSON.stringify(out.flags));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
})();
