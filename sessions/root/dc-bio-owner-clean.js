// Clear the private Note (old agent text) and re-save bio unchanged, then verify.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const NEW = 'Computer professional and digital native.';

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
    const note = p.locator('textarea[maxlength="256"]').first();
    log('NOTE_COUNT', await note.count());
    if (await note.count()) {
      log('NOTE_BEFORE', JSON.stringify((await note.inputValue().catch(()=> '')).slice(0,80)));
      await note.click();
      await p.keyboard.press('Control+A');
      await p.keyboard.press('Backspace');
      await p.waitForTimeout(400);
      log('NOTE_AFTER_CLEAR', JSON.stringify(await note.inputValue().catch(()=> '')));
    }
    // re-save bio unchanged to trigger the editor save
    const bio = p.getByText(NEW, { exact: false }).first();
    log('BIO_MATCH', await bio.count());
    await bio.scrollIntoViewIfNeeded().catch(()=>{});
    await bio.click({ timeout: 8000 }).catch(()=>{});
    await p.waitForTimeout(1800);
    const ce = p.locator('[contenteditable="true"]').first();
    log('CE', await p.locator('[contenteditable="true"]').count());
    await ce.click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type(NEW, { delay: 8 });
    await p.getByText('Member Since', { exact: false }).first().click({ timeout: 5000 }).catch(()=>{});
    await p.waitForTimeout(1800);
    const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
    log('SAVE_COUNT', await save.count());
    if (await save.count()) { await save.click(); log('save clicked'); }
    await p.waitForTimeout(3000);
    await p.screenshot({ path: '/tmp/dc-bio2-resave.png' });

    // full reload verify
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1200);
    await openEditor(p);
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('HAS_NEW', txt.includes(NEW));
    log('OLD_ANYWHERE', txt.includes('Runbooks for other agents') || txt.includes('linkedin.com/in/dario-paul') || /\bagent\b/i.test(txt));
    log('SNIP', (()=>{const i=txt.indexOf('Bio'); return txt.slice(i, i+240);})());
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-discord-about-owner-line.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-bio2-err2.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
