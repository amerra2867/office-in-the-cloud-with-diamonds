const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const EMAIL = 'DarioPaul564@hotmail.com', PASS = 'Kmt8C5tDsF';

async function outlookCode(ctx) {
  const q = await ctx.newPage();
  q.setDefaultTimeout(25000);
  await q.goto('https://outlook.live.com/mail/0/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await q.waitForTimeout(5000);
  log('OUTLOOK_URL', q.url(), await q.title());
  // email step
  const em = q.locator('input[type=email]:visible, #i0116:visible').first();
  if (await em.count()) {
    await em.fill(EMAIL);
    const nb = q.locator('#idSIButton9:visible, button[type=submit]:visible').first();
    await nb.click().catch(async()=>{ await em.press('Enter'); });
    await q.waitForTimeout(6000);
  }
  log('OUTLOOK_STEP2', q.url(), await q.title());
  const pw = q.locator('input[type=password]:visible, #i0118:visible').first();
  if (await pw.count()) {
    await pw.fill(PASS);
    await q.locator('#idSIButton9:visible, button[type=submit]:visible').first().click().catch(async()=>{ await pw.press('Enter'); });
    await q.waitForTimeout(8000);
  }
  // stay signed in?
  const stay = q.locator('#idSIButton9:visible').first();
  if (await stay.count()) { await stay.click().catch(()=>{}); await q.waitForTimeout(6000); }
  log('OUTLOOK_AFTER', q.url(), await q.title());
  let txt = (await q.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
  log('OUTLOOK_TEXT', txt.slice(0,400));
  // search LinkedIn mail
  for (let i=0;i<10;i++) {
    const subj = await q.evaluate(() => [...document.querySelectorAll('[role=option], [aria-label*="LinkedIn"], .lvHighlightSubjectClass')].map(e=>e.innerText).join(' || ').slice(0,600)).catch(()=> '');
    if (/LinkedIn/i.test(subj)) break;
    await q.waitForTimeout(3000);
  }
  // click newest LinkedIn row
  const row = q.locator('[role=option]', { hasText: 'LinkedIn' }).first();
  if (await row.count()) { await row.click(); await q.waitForTimeout(5000); }
  txt = (await q.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
  log('MAIL_TEXT', txt.slice(0,1200));
  await q.screenshot({ path: '/tmp/outlook-code.png' });
  const m = txt.match(/\b(\d{6})\b/);
  await q.close();
  return m ? m[1] : null;
}

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-linkedin-bought', {
    headless: false, channel: 'chrome', viewport: null, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(3500);
    await p.locator('input[type=email]:visible').first().fill(EMAIL);
    await p.locator('input[type=password]:visible').first().fill(PASS);
    await p.locator('input[type=password]:visible').first().press('Enter');
    await p.waitForTimeout(12000);
    let txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
    log('LI_URL', p.url());
    log('LI_TEXT', txt.slice(0,300));
    if (!/verification code|sent a code/i.test(txt)) { log('NO_CHALLENGE'); await ctx.close(); return; }
    log('CHALLENGE_UP');
    const code = await outlookCode(ctx);
    log('GOT_CODE', code ? 'yes' : 'no');
    if (!code) { log('STOP_NO_CODE'); await ctx.close(); return; }
    await p.bringToFront();
    const ci = p.locator('input[type=text]:visible, input[inputmode=numeric]:visible').first();
    log('CODE_INPUTS', await p.locator('input:visible').count());
    await ci.fill(code);
    await p.locator('button[type=submit]:visible, button:has-text("Submit"):visible, button:has-text("Verify"):visible').first().click().catch(async()=>{ await ci.press('Enter'); });
    await p.waitForTimeout(14000);
    log('FINAL_URL', p.url());
    log('FINAL_TITLE', await p.title());
    txt = (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ');
    log('FINAL_TEXT', txt.slice(0,400));
    log('FEED', /\/feed/.test(p.url()));
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x=>x.name==='li_at'));
    await p.screenshot({ path: '/tmp/li-after-code.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
