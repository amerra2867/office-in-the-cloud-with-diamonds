// Discord: replace About Me with the owner's exact line, save, verify on reload.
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
    // click the existing bio text to enter edit mode
    const bioText = p.getByText('Runbooks for other agents', { exact: false }).first();
    log('BIO_TEXT_MATCHES', await bioText.count());
    if (await bioText.count()) {
      await bioText.scrollIntoViewIfNeeded().catch(()=>{});
      const bb = await bioText.boundingBox();
      if (bb) await p.mouse.click(bb.x + Math.min(bb.width / 2, 60), bb.y + bb.height / 2);
      else await bioText.click({ force: true });
    } else {
      await p.evaluate(() => document.querySelector('[aria-label="Edit bio"]')?.click());
    }
    await p.waitForTimeout(2200);
    const ce = p.locator('[contenteditable="true"]').first();
    log('CE_COUNT', await p.locator('[contenteditable="true"]').count());
    log('CURRENT', JSON.stringify((await ce.innerText().catch(()=> '')).slice(0, 220)));
    await ce.click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type(NEW, { delay: 8 });
    await p.waitForTimeout(500);
    log('TYPED', JSON.stringify((await ce.innerText().catch(()=> '')).slice(0, 120)));
    await p.screenshot({ path: '/tmp/dc-bio2-typed.png' });
    // blur
    await p.getByText('Member Since', { exact: false }).first().click({ timeout: 5000 }).catch(()=>{});
    await p.waitForTimeout(2000);
    const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
    log('SAVE_COUNT', await save.count());
    if (await save.count()) { await save.click(); log('save clicked'); }
    await p.waitForTimeout(3000);
    await p.screenshot({ path: '/tmp/dc-bio2-saved.png' });

    // verify after a full reload
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1200);
    await openEditor(p);
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    const hasNew = txt.includes(NEW);
    const hasOld = txt.includes('Runbooks for other agents') || txt.includes('linkedin.com/in/dario-paul');
    log('VERIFY_HAS_NEW', hasNew);
    log('VERIFY_OLD_STILL', hasOld);
    const ce2 = p.locator('[contenteditable="true"]').first();
    log('VERIFY_CE', await ce2.count() ? JSON.stringify((await ce2.innerText().catch(()=>'')).slice(0,120)) : '(none)');
    log('SNIP', (()=>{const i=txt.indexOf('Bio'); return txt.slice(i, i+220);})());
    await p.screenshot({ path: '/home/isomux/identity-shots/2026-12-06-discord-about-owner-line.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-bio2-err.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
