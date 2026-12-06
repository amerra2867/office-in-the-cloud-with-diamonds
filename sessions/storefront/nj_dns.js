// nj_dns.js — probe the Njalla panel with the saved session.
//   node nj_dns.js [url] [--shot=name]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const url = process.argv[2] || 'https://njal.la/domains/';
  const shotArg = process.argv.find((a) => a.startsWith('--shot='));
  const shot = shotArg ? shotArg.slice(7) : 'nj';
  const ctx = await chromium.launchPersistentContext('/home/isomux/.njalla-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.screenshot({ path: `/tmp/${shot}.png`, fullPage: false });
  const text = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{3,}/g, '\n').slice(0, 1500);
  const links = await page.evaluate(() => [...document.querySelectorAll('a')].slice(0, 40).map((a) => a.getAttribute('href') + ' | ' + (a.innerText || '').trim().slice(0, 40)));
  console.log('URL', page.url());
  console.log('TEXT', text);
  console.log('LINKS');
  console.log(links.join('\n'));
  await ctx.close();
})();
