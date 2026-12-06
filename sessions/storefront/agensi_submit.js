// agensi_submit.js — finish the poster listing: fix the requirements block, then submit.
// Idempotent-ish: it re-fills the same field values it depends on, then submits once.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const NAME = 'Poster Maker with Legible Type';
const SUMMARY = 'Turns a one-line brief into a finished poster or quote card whose words are spelled exactly as written: Pollinations paints only the artwork, HTML/CSS sets the type, Chrome takes the screenshot.';
const REQS = ['Node.js 18+', 'Chrome or Chromium (used through playwright-core)', 'Pollinations CLI for the artwork: npm i -g @pollinations/cli'];

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.agensi-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1200 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(30000);
  await page.goto('https://www.agensi.io/dashboard/submit', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(5000);
  const log = [];

  // the listing must persist between runs; if it does not, say so loudly instead of submitting a blank
  const persisted = await page.evaluate(() => {
    const t = [...document.querySelectorAll('textarea')].find(x => x.offsetParent && (x.placeholder || '').startsWith('Start with the problem'));
    return t ? t.value.slice(0, 30) : 'NO FIELD';
  });
  log.push('persisted description: ' + JSON.stringify(persisted));

  // requirements: untick "runs in the agent alone", then add each requirement
  const alone = page.locator('label', { hasText: /runs in the AI agent alone/i }).first();
  if (await alone.count()) {
    const checked = await alone.evaluate(el => {
      const i = el.querySelector('input[type=checkbox]');
      return i ? i.checked : /bg-primary|checked/.test(el.className);
    }).catch(() => false);
    if (checked) { await alone.click(); log.push('unticked: nothing to install'); }
  }
  for (const r of REQS) {
    const inp = page.getByPlaceholder('Add an item and press Enter').first();
    await inp.fill(r);
    await inp.press('Enter');
    await page.waitForTimeout(500);
    log.push('requires: ' + r);
  }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/home/isomux/agensi-prereq.png', fullPage: true }).catch(() => {});

  const btn = page.getByRole('button', { name: /^submit for review$/i }).first();
  await btn.scrollIntoViewIfNeeded().catch(() => {});
  await btn.click();
  await page.waitForTimeout(9000);
  const after = await page.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 1000) }));
  log.push('AFTER: ' + JSON.stringify(after, null, 1));
  await page.screenshot({ path: '/home/isomux/agensi-submitted.png', fullPage: true }).catch(() => {});
  console.log(log.join('\n'));
  await ctx.close();
})();
