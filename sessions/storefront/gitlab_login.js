// Log into GitLab with the saved credentials, then mint a personal access token.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');

const env = fs.readFileSync('/home/isomux/.gitlab.env', 'utf8');
const user = env.match(/GITLAB_USER=(.*)/)[1].trim();
const pass = env.match(/GITLAB_PASS=(.*)/)[1].trim();

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.gitlab-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(30000);

  await page.goto('https://gitlab.com/users/sign_in', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: '/tmp/gl1.png' });
  const st = async (t) => {
    const s = await page.evaluate(() => ({
      url: location.href,
      inputs: [...document.querySelectorAll('input')].map(i => i.id || i.name).slice(0, 10),
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 180),
    }));
    console.log(t, JSON.stringify(s));
    await page.screenshot({ path: `/tmp/gl-${t}.png` });
  };
  await st('login');

  const fill = async (sel, v) => { const el = await page.$(sel); if (el) { await el.fill(v); return true; } return false; };
  const u = await fill('#user_login', user) || await fill('input[name="user[login]"]', user);
  const p = await fill('#user_password', pass) || await fill('input[name="user[password]"]', pass);
  console.log('filled', u, p);
  if (u && p) {
    const b = await page.$('input[type=submit], button[type=submit]');
    if (b) await b.click();
    await page.waitForTimeout(8000);
    await st('after-login');
  }
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
