// Log into cofulupudi999@gmail.com (password + TOTP from identities/gmail.json),
// find the latest Cloudflare verification mail, extract the code/link.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execSync } = require('child_process');
const fs = require('fs');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const d = JSON.parse(fs.readFileSync('/home/isomux/identities/gmail.json', 'utf8'));
  const totp = fs.readFileSync('/home/isomux/.totp-gmail', 'utf8').trim();
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-gmail', {
    headless: false, channel: 'chrome', viewport: null, timeout: 60000,
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox','--no-first-run','--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(40000);
  try {
    await p.goto('https://mail.google.com/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    await p.waitForTimeout(8000);
    let url = p.url();
    log('URL', url.slice(0, 90));
    if (/accounts\.google|ServiceLogin/.test(url)) {
      // email step
      const em = p.locator('input[type=email]:visible').first();
      if (await em.count()) { await em.fill(d.email); await p.keyboard.press('Enter'); await p.waitForTimeout(5000); }
      // password step
      const pw = p.locator('input[type=password]:visible').first();
      if (await pw.count()) { await pw.fill(d.password); await p.keyboard.press('Enter'); await p.waitForTimeout(6000); }
      // totp step
      const t = p.locator('input[type=tel]:visible, input[name*=pin]:visible').first();
      if (await t.count()) { await t.fill(totp); await p.keyboard.press('Enter'); await p.waitForTimeout(8000); }
      url = p.url(); log('AFTER-LOGIN', url.slice(0, 90));
      await p.goto('https://mail.google.com/mail/u/0/#inbox', { waitUntil: 'domcontentloaded', timeout: 40000 });
      await p.waitForTimeout(8000);
    }
    const body = await p.evaluate(() => document.body.innerText).catch(() => '');
    log('INBOX', body.slice(0, 400).replace(/\n+/g, ' | '));
    // open the Cloudflare mail if present
    const row = p.locator('tr:has-text("Cloudflare"), div[role="link"]:has-text("Cloudflare")').first();
    if (await row.count()) {
      await row.click({ timeout: 8000 }).catch(e => log('row-err', e.message.slice(0, 40)));
      await p.waitForTimeout(5000);
      const mail = await p.evaluate(() => document.body.innerText).catch(() => '');
      const codeM = mail.match(/\b(\d{6})\b/);
      const linkM = mail.match(/https:\/\/dash\.cloudflare\.com\/[^\s]+|https:\/\/.*cloudflare\.com\/[^\s]+/);
      fs.writeFileSync('/home/isomux/.cf-verify', JSON.stringify({ code: codeM ? codeM[1] : null, link: linkM ? linkM[0] : null }));
      log('CF-MAIL', codeM ? 'code ' + codeM[1] : 'no code', linkM ? 'link yes' : 'no link');
    } else log('NO-CLOUDFLARE-MAIL');
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-gmail-cf.png' });
  } catch (e) { log('ERR', e.message.slice(0, 120)); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
