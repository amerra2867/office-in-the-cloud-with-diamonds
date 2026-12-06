// agensi_probe.js — what does agensi.io/dashboard/submit actually need?
// Prints JSON: {url, title, text, buttons, inputs, signedIn}
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.agensi-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(40000);
  const url = process.argv[2] || 'https://www.agensi.io/dashboard/submit';
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
  } catch (e) {}
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => ({
    url: location.href,
    title: document.title,
    text: (document.body.innerText || '').slice(0, 3000),
    buttons: [...document.querySelectorAll('button,a[role=button]')].map(b => (b.innerText || '').trim()).filter(Boolean).slice(0, 30),
    inputs: [...document.querySelectorAll('input,textarea,select')].map(i => ({
      type: i.type, name: i.name, placeholder: i.placeholder, label: (i.labels && i.labels[0] && i.labels[0].innerText) || '' })).slice(0, 30),
  }));
  info.signedIn = !/sign in|log in|sign up/i.test(info.text.slice(0, 400));
  await page.screenshot({ path: '/home/isomux/agensi-submit.png', fullPage: true }).catch(() => {});
  console.log(JSON.stringify(info));
  await ctx.close();
})();
