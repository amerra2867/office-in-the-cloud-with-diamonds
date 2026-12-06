// Discord settings modal: open gear, go to Profiles, dump fields.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
    channel: 'chrome', headless: false, viewport: { width: 1280, height: 900 },
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-sandbox', '--lang=en-US', '--disable-blink-features=AutomationControlled'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    for (let i = 0; i < 20; i++) { await p.waitForTimeout(1500); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
    const gear = p.locator('button[aria-label="User Settings"]').first();
    log('GEAR', await gear.count());
    if (!(await gear.count())) {
      const alts = await p.evaluate(() => [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>e.getAttribute('aria-label')||e.innerText.trim().slice(0,30)).filter(Boolean).slice(0,60));
      log('BUTTONS', JSON.stringify(alts));
    }
    await gear.click({ timeout: 15000 });
    await p.waitForTimeout(3000);
    log('MODAL_URL', p.url());
    const nav = await p.evaluate(() => [...document.querySelectorAll('[role="tab"], [role="button"], a, button')].filter(e=>e.offsetWidth).map(e=>(e.innerText||'').trim().replace(/\s+/g,' ')).filter(t=>t && t.length<40).slice(0,80));
    log('NAV', JSON.stringify([...new Set(nav)]));
    await p.screenshot({ path: '/tmp/dc-settings-open.png' });
    // click Profile(s)
    const prof = p.getByRole('tab', { name: /^profiles?$/i }).first();
    log('PROF_TAB', await prof.count());
    if (await prof.count()) { await prof.click(); await p.waitForTimeout(4000); }
    else {
      const candidates = p.locator('[role="tab"], [role="button"], button, a').filter({ hasText: /^profiles?$/i });
      log('PROF_ALT', await candidates.count());
      if (await candidates.count()) { await candidates.first().click(); await p.waitForTimeout(4000); }
    }
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,name:e.name||'',al:e.getAttribute('aria-label')||'',ph:e.placeholder||'',max:e.maxLength,val:(e.value||e.innerText||'').slice(0,140)})));
    log('FIELDS', JSON.stringify(fields).slice(0, 2000));
    await p.screenshot({ path: '/tmp/dc-profiles-tab.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err2.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
