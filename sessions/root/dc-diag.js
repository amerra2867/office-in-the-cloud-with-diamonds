// Diagnose Discord editor open state.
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
    for (let i = 0; i < 20; i++) { await p.waitForTimeout(1200); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
    log('STEP1');
    await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
    await p.waitForTimeout(2500);
    log('SETTINGS_TEXT', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,500));
    const edit = p.getByText('Edit Profiles', { exact: false }).first();
    log('EDIT_COUNT', await edit.count());
    await edit.click({ timeout: 15000 });
    await p.waitForTimeout(4500);
    const d = await p.evaluate(() => ({
      editables: [...document.querySelectorAll('[contenteditable="true"]')].map(e=>({al:e.getAttribute('aria-label')||'', vis:!!(e.offsetWidth||e.offsetHeight), txt:(e.innerText||'').slice(0,80)})),
      hasEditBio: !!document.querySelector('[aria-label="Edit bio"]'),
      dialog: [...document.querySelectorAll('[role="dialog"]')].map(e=>e.innerText.slice(0,100)),
      text: document.body.innerText.replace(/\n+/g,' | ').slice(0, 900),
    }));
    log('STATE', JSON.stringify(d).slice(0, 3000));
    await p.screenshot({ path: '/tmp/dc-diag.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-diag-err.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
})();
