// Read-only: contact info overlay + email settings screenshot + profile prompts wording.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const txt = async (p) => (await p.evaluate(() => document.body.innerText).catch(() => '')).replace(/\n+/g, ' | ');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' }, args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/in/dario-paul-3870a5451/overlay/contact-info/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('CONTACT_URL', p.url());
    log('CONTACT_TEXT', (await txt(p)).slice(0, 900));
    await p.screenshot({ path: '/tmp/li-contact-info.png' });

    await p.goto('https://www.linkedin.com/mypreferences/d/manage-email-addresses', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    log('EMAIL_TEXT', (await txt(p)).slice(0, 700));
    await p.screenshot({ path: '/tmp/li-email-settings.png' });

    await p.goto('https://www.linkedin.com/in/dario-paul-3870a5451/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(5000);
    const t = await txt(p);
    log('VERIFY_PROMPT', (t.match(/.{0,120}Verify in 2 minutes.{0,200}/) || [''])[0]);
    log('PROFILE_HEAD', t.slice(0, 700));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
