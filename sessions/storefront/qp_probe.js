// qp_probe.js — open QuantumProxies in a real headful browser on Xvfb :99 and report what is on screen.
// Usage: node qp_probe.js [url] [--click=selectorOrText]
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const url = process.argv[2] || 'https://quantumproxies.io/';
const clickArg = process.argv.find((a) => a.startsWith('--click='));

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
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
    const target = clickArg.slice('--click='.length);
    try {
      const byText = page.getByText(target, { exact: false }).first();
      if (await byText.count()) await byText.click({ timeout: 8000 });
      else await page.click(target, { timeout: 8000 });
      await page.waitForTimeout(4000);
    } catch (e) {
      console.log('CLICK FAILED:', e.message.split('\n')[0]);
    }
  }

  const text = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{3,}/g, '\n\n').slice(0, 2500);
  const fields = await page.evaluate(() =>
    [...document.querySelectorAll('input,select,textarea,button,a')]
      .slice(0, 60)
      .map((e) => `${e.tagName.toLowerCase()}${e.type ? '[' + e.type + ']' : ''} name=${e.name || ''} id=${e.id || ''} text=${(e.innerText || e.placeholder || '').trim().slice(0, 40)}`)
  );
  const shot = '/tmp/qp-' + Date.now() + '.png';
  await page.screenshot({ path: shot, fullPage: false });
  console.log('URL', page.url());
  console.log('SHOT', shot);
  console.log('--- TEXT ---');
  console.log(text);
  console.log('--- FIELDS ---');
  console.log(fields.join('\n'));
  await ctx.close();
})();
