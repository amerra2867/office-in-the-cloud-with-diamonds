// Read-only state inspection after login: feed, profile, email verification status, notifications.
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
    await p.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('FEED', p.url(), '|', (await txt(p)).slice(0, 120));
    if (!/feed/.test(p.url())) throw new Error('not logged in');
    await p.screenshot({ path: '/tmp/li-state-feed.png' });

    await p.goto('https://www.linkedin.com/in/dario-paul-3870a5451/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('PROFILE_URL', p.url());
    log('PROFILE_TEXT', (await txt(p)).slice(0, 1100));
    await p.screenshot({ path: '/tmp/li-state-profile.png', fullPage: false });

    for (const u of ['https://www.linkedin.com/mypreferences/d/email-addresses', 'https://www.linkedin.com/psettings/email', 'https://www.linkedin.com/mypreferences/d/manage-email-addresses']) {
      const r = await p.goto(u, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => null);
      await p.waitForTimeout(5000);
      const t = await txt(p);
      log('EMAILSET', u, '->', p.url(), (r && r.status()), '|', t.slice(0, 700));
      if (/verified|email address/i.test(t) && !/page not found|404/i.test(t.slice(0, 200))) { await p.screenshot({ path: '/tmp/li-state-email.png' }); break; }
    }

    await p.goto('https://www.linkedin.com/notifications/', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(5000);
    log('NOTIF', p.url(), '|', (await txt(p)).slice(0, 800));
    await p.screenshot({ path: '/tmp/li-state-notifications.png' });

    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
