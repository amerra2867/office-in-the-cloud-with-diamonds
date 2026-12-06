// Clear the private Note field (accidentally filled), keep bio.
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
    await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
    await p.waitForTimeout(2500);
    await p.getByText('Edit Profiles', { exact: false }).first().click({ timeout: 15000 });
    await p.waitForTimeout(4500);
    const note = p.locator('textarea[maxlength="256"]').first();
    log('NOTE_COUNT', await note.count());
    if (await note.count()) {
      const v = await note.inputValue().catch(()=> '');
      log('NOTE_BEFORE', JSON.stringify(v.slice(0,120)));
      await note.click();
      await note.click(); await p.keyboard.press('Control+A'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace');
      await p.keyboard.press('Tab');
      await p.waitForTimeout(2000);
      const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
      log('SAVE', await save.count());
      if (await save.count()) { await save.click(); await p.waitForTimeout(2500); }
      await p.screenshot({ path: '/tmp/dc-note-cleared.png' });
    }
    // reopen and verify
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1200);
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
    await p.waitForTimeout(2000);
    await p.getByText('Edit Profiles', { exact: false }).first().click({ timeout: 15000 });
    await p.waitForTimeout(4000);
    const note2 = p.locator('textarea[maxlength="256"]').first();
    log('NOTE_AFTER', JSON.stringify((await note2.count()) ? (await note2.inputValue().catch(()=> '')).slice(0,100) : 'n/a'));
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('BIO_STILL', txt.includes('Runbooks for other agents'));
    await p.screenshot({ path: '/tmp/dc-note-verified.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
