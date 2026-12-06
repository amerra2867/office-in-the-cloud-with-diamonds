// Drive a real signup with the server's Chrome via playwright-core over CDP.
// Step 1: land on the page and report what's actually there.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

(async () => {
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const ctx = browser.contexts()[0] || await browser.newContext();
  const page = await ctx.newPage();
  const target = process.argv[2] || 'https://dev.to/enter?signup';
  await page.goto(target, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/tmp/signup.png', fullPage: true });
  const info = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll('input,button,select,textarea')].map(e => ({
      tag: e.tagName.toLowerCase(), name: e.getAttribute('name'), id: e.id,
      type: e.getAttribute('type'), text: (e.textContent || '').trim().slice(0, 40),
      ph: e.getAttribute('placeholder') || ''
    }));
    const caps = [...document.querySelectorAll('iframe')].map(f => f.src).filter(s => /captcha/i.test(s));
    return { url: location.href, title: document.title, inputs, caps };
  });
  console.log(JSON.stringify(info, null, 1).slice(0, 3000));
  await browser.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
