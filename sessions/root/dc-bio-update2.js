// Discord: click Edit bio, type About Me, blur, save if a Save control appears, verify on reload.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const ABOUT = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';

async function openEditor(p) {
  await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(1200); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
  await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
  await p.waitForTimeout(2500);
  await p.getByText('Edit Profiles', { exact: false }).first().click({ timeout: 15000 });
  await p.waitForTimeout(4500);
}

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
    await openEditor(p);
    await p.locator('[aria-label="Edit bio"]').first().click({ timeout: 15000 });
    await p.waitForTimeout(2500);
    const dump1 = await p.evaluate(() => ({
      inputs: [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,al:e.getAttribute('aria-label')||'',max:e.maxLength,val:(e.value||e.innerText||'').slice(0,120)})),
      buttons: [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')).filter(t=>t && t.length<30),
    }));
    log('EDITOR_INPUTS', JSON.stringify(dump1.inputs));
    log('EDITOR_BUTTONS', JSON.stringify(dump1.buttons.slice(0,50)));
    await p.screenshot({ path: '/tmp/dc-bio-edit-open.png' });

    const ta = p.locator('textarea').first();
    log('TA', await p.locator('textarea').count());
    if (await p.locator('textarea').count()) {
      log('CUR', JSON.stringify((await ta.inputValue().catch(()=>'')).slice(0,150)));
      await ta.click();
      await ta.fill('');
      await ta.type(ABOUT, { delay: 5 });
      await p.waitForTimeout(500);
      console.log('TYPED_LEN', (await ta.inputValue()).length);
      await p.screenshot({ path: '/tmp/dc-bio-typed2.png' });
      // blur
      await p.locator('h2', { hasText: 'Bio' }).first().click({ timeout: 5000 }).catch(()=>{});
      await p.waitForTimeout(1500);
      // any save / done button
      const btns = await p.evaluate(() => [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')).filter(t=>/save|done|apply|update/i.test(t)));
      log('SAVE_BTNS', JSON.stringify(btns));
      const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
      log('SAVE_ROLE', await save.count());
      if (await save.count()) { await save.click(); log('save clicked'); }
      else { const sv = p.locator('button').filter({ hasText: /\bsave\b/i }).first(); if (await sv.count()) { await sv.click(); log('save alt'); } }
      await p.waitForTimeout(3000);
      await p.screenshot({ path: '/tmp/dc-bio-saved2.png' });
      const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
      log('HAS_ON_PAGE', txt.includes('Runbooks for other agents'));
    }
    // verify: reload fully and check the editor preview
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await openEditor(p);
    const txt2 = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('VERIFY_HAS', txt2.includes('Runbooks for other agents'));
    log('VERIFY_SNIP', txt2.slice(txt2.indexOf('Wonroy'), txt2.indexOf('Wonroy') + 400));
    await p.screenshot({ path: '/tmp/dc-bio-verified2.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err5.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
