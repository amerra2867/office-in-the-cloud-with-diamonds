// br_probe.js — generic headful probe: open a URL in a saved profile, print text + fields + screenshot.
//   node br_probe.js <profileDir> <url> [--click=text] [--shot=name]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const profile = process.argv[2];
  const url = process.argv[3];
  const clickArg = process.argv.find((a) => a.startsWith('--click='));
  const shotArg = process.argv.find((a) => a.startsWith('--shot='));
  const shot = '/tmp/' + (shotArg ? shotArg.slice(7) : 'probe') + '.png';

  const ctx = await chromium.launchPersistentContext(profile, {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);
  if (clickArg) {
    const t = clickArg.slice(8);
    const el = page.getByText(t, { exact: false }).first();
    if (await el.count()) { await el.click({ timeout: 8000 }).catch((e) => console.log('CLICK ERR', e.message.split('\n')[0])); await page.waitForTimeout(4000); }
    else console.log('CLICK TARGET NOT FOUND:', t);
  }
  await page.screenshot({ path: shot });
  const text = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{3,}/g, '\n').slice(0, 1800);
  const fields = await page.evaluate(() => [...document.querySelectorAll('input,select,textarea,button,a')].slice(0, 40)
    .map((e) => `${e.tagName.toLowerCase()}${e.type ? '[' + e.type + ']' : ''} name=${e.name || ''} txt=${(e.innerText || e.placeholder || '').trim().slice(0, 30)}`));
  console.log('URL', page.url());
  console.log('SHOT', shot);
  console.log('TEXT', text);
  console.log('FIELDS', fields.join(' | '));
  await ctx.close();
})();
