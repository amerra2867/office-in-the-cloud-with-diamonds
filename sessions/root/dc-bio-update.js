// Discord new editor: click Bio placeholder, inspect modal, fill About Me, save.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const ABOUT = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';

async function openEditor(p) {
  await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(1200); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
  await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
  await p.waitForTimeout(2500);
  await p.getByText('Edit Profiles', { exact: false }).first().click({ timeout: 15000 });
  await p.waitForTimeout(4000);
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
    const bio = p.getByText('Describe yourself like a game character', { exact: false }).first();
    log('BIO_PLACEHOLDER', await bio.count());
    if (await bio.count()) { await bio.click({ timeout: 10000 }); log('clicked bio'); }
    else {
      // click the "Bio" label area
      await p.getByText('Bio', { exact: true }).first().click({ timeout: 10000 }).catch(e=>log('bioLabelErr', e.message.slice(0,50)));
    }
    await p.waitForTimeout(3000);
    const dump = await p.evaluate(() => ({
      inputs: [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,al:e.getAttribute('aria-label')||'',ph:e.placeholder||'',max:e.maxLength,val:(e.value||e.innerText||'').slice(0,150)})),
      buttons: [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')).filter(Boolean).slice(0,60),
      text: document.body.innerText.replace(/\n+/g,' | ').slice(0, 700),
    }));
    log('MODAL_INPUTS', JSON.stringify(dump.inputs));
    log('MODAL_BUTTONS', JSON.stringify(dump.buttons));
    log('MODAL_TEXT', dump.text);
    await p.screenshot({ path: '/tmp/dc-bio-modal.png' });

    let ta = p.locator('textarea').first();
    const n = await p.locator('textarea').count();
    log('TEXTAREAS', n);
    if (n) {
      const cur = await ta.inputValue().catch(()=> '');
      log('CUR', JSON.stringify(cur.slice(0,200)));
      await ta.click();
      await ta.fill('');
      await ta.type(ABOUT, { delay: 6 });
      await p.keyboard.press('Tab');
      await p.waitForTimeout(700);
      log('TYPED', JSON.stringify(await ta.inputValue().catch(()=> '')));
      await p.screenshot({ path: '/tmp/dc-bio-typed.png' });
      const btns = await p.evaluate(() => [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||'').trim().replace(/\s+/g,' ')).filter(t=>/save|done|apply|update/i.test(t)));
      log('SAVE_CANDIDATES', JSON.stringify(btns));
      const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
      if (await save.count()) { await save.click(); log('save clicked'); }
      else {
        const sv = p.locator('button').filter({ hasText: /save/i }).first();
        if (await sv.count()) { await sv.click(); log('save alt clicked'); }
      }
      await p.waitForTimeout(3500);
      await p.screenshot({ path: '/tmp/dc-bio-saved.png' });
    }
    // verify: close settings, reopen editor, click bio, read
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1500);
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await openEditor(p);
    const bio2 = p.getByText(ABOUT.slice(0, 40), { exact: false }).first();
    log('VISIBLE_AFTER_RELOAD', await bio2.count());
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('HAS_ABOUT', txt.includes('Runbooks for other agents'));
    log('PROFILE_SNIP', txt.slice(txt.indexOf('Wonroy'), txt.indexOf('Wonroy') + 300));
    await p.screenshot({ path: '/tmp/dc-bio-verified.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err4.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
