// isomux-pair.js — pair the already-running Chrome (CDP 9334) with the office, using a code.
//   node isomux-pair.js <code>
// Codes live 5 minutes: run this the moment the code arrives. The Chrome instance is started
// by isomux-browser.sh and stays up, so a successful pair survives this script exiting.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const CODE = process.argv[2];
const EXT_ID = 'hjggigbhjpjhknjknlomeigjkgojeojc';

(async () => {
  if (!CODE) { console.error('usage: node isomux-pair.js <code>'); process.exit(2); }
  const browser = await chromium.connectOverCDP('http://127.0.0.1:9334');
  const ctx = browser.contexts()[0];
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${EXT_ID}/connection.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('#office').fill('https://office.isomux.app');
  await page.locator('#code').fill(CODE);
  await page.locator('#pair').click();
  await page.waitForTimeout(10000);
  const out = await page.evaluate(() => ({
    heading: (document.querySelector('#office-heading') || {}).innerText || '',
    status: (document.querySelector('#status') || {}).innerText || '',
    office: (document.querySelector('#office-picker') || {}).innerText || '',
  }));
  console.log(JSON.stringify(out));
  await page.close();
  await browser.close();   // closes the CDP connection only, not the Chrome process
})();
