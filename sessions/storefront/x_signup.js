// x_signup.js — create an X account with the AgentLine number (SMS receive verified).
const { chromium } = require('/opt/isomux/node_modules/playwright-core');
const fs = require('fs');
const cfg = JSON.parse(fs.readFileSync('/home/isomux/.agentline.json', 'utf8'));
const nm = JSON.parse(fs.readFileSync('/home/isomux/identities/nodemaven.json', 'utf8'));
const NUM_ID = 'num_MC6TZmXTSY0U0nnQ';
const PHONE = process.argv[2] || '+12076306349';

const since = async () => {
  const r = await fetch(`https://api.agentline.cloud/v1/messages?number_id=${NUM_ID}`, { headers: { Authorization: `Bearer ${cfg.agent_token}` } });
  const all = await r.json();
  return new Set(all.map(m => m.id));
};
const newest = async (before) => {
  for (let i = 0; i < 30; i++) {
    const r = await fetch(`https://api.agentline.cloud/v1/messages?number_id=${NUM_ID}`, { headers: { Authorization: `Bearer ${cfg.agent_token}` } });
    const all = await r.json();
    const fresh = all.filter(m => !before.has(m.id) && m.direction === 'inbound');
    if (fresh.length) return fresh[0];
    await new Promise(r => setTimeout(r, 5000));
  }
  return null;
};


const clickVisible = async (page, text, timeout = 25000) => {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const btns = page.locator(`button:has-text("${text}")`);
    const n = await btns.count();
    for (let i = 0; i < n; i++) {
      if (await btns.nth(i).isVisible().catch(() => false)) { await btns.nth(i).click(); return true; }
    }
    await new Promise(r => setTimeout(r, 700));
  }
  return false;
};

(async () => {
  const seen = await since();
  const ctx = await chromium.launchPersistentContext('/home/isomux/.x-phone-profile', { headless: true, proxy: { server: `http://${nm.host}:${nm.ports.http}`, username: nm.username, password: nm.password }, executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-blink-features=AutomationControlled','--lang=en-US'], viewport: { width: 1280, height: 900 }, userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36' });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(40000);
  await page.goto('https://x.com/i/flow/signup', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(7000);
  await page.getByText('Continue with phone', { exact: false }).first().click();
  await page.waitForTimeout(5000);
  const field = page.locator('input[name="phone"], input[type="tel"]').first();
  await field.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Backspace');
  await page.keyboard.type(PHONE.replace(/^\+1/, '').replace(/\D/g, ''), { delay: 60 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: '/tmp/x-p1.png' });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(4000);
  await clickVisible(page, 'Continue', 15000);
  await page.waitForTimeout(9000);
  await page.waitForTimeout(9000);
  await page.screenshot({ path: '/tmp/x-p2.png' });
  console.log('AFTER_PHONE_URL', page.url());
  console.log('AFTER_PHONE_TEXT', (await page.evaluate(() => document.body.innerText)).replace(/\n+/g,' | ').slice(0, 400));

  const codeField = page.locator('input[name="verification_code"], input[inputmode="numeric"], input[autocomplete="one-time-code"]').first();
  if (!(await codeField.count())) { console.log('NO_CODE_FIELD'); await ctx.close(); return; }

  const msg = await newest(seen);
  console.log('SMS', msg ? JSON.stringify({ from: msg.from_number, body: msg.body }) : 'NONE');
  if (!msg) { await ctx.close(); return; }
  const code = (msg.body.match(/\b(\d{6,8})\b/) || [])[1];
  console.log('CODE', code || 'unparsed');
  if (!code) { await ctx.close(); return; }
  await codeField.fill(code);
  await page.waitForTimeout(1500);
  await clickVisible(page, 'Continue');
  await page.waitForTimeout(9000);
  await page.screenshot({ path: '/tmp/x-p3.png' });
  console.log('AFTER_CODE_URL', page.url());
  console.log('AFTER_CODE_TEXT', (await page.evaluate(() => document.body.innerText)).replace(/\n+/g,' | ').slice(0, 500));
  await ctx.close();
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
