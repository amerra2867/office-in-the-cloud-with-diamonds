// Discord: set bio via contenteditable, clear private note, verify on fresh reload.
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
    await p.evaluate(() => document.querySelector('[aria-label="Edit bio"]')?.click());
    await p.waitForTimeout(2000);
    const ed = p.locator('[contenteditable="true"][aria-label="Write a brief intro"]').first();
    log('EDITABLE_COUNT', await ed.count());
    if (!(await ed.count())) throw new Error('bio contenteditable missing');
    log('CURRENT', JSON.stringify((await ed.innerText()).slice(0, 200)));
    await ed.click();
    await p.keyboard.press('Control+A');
    await p.keyboard.type(ABOUT, { delay: 4 });
    await p.waitForTimeout(600);
    log('TYPED', JSON.stringify((await ed.innerText()).slice(0, 200)));
    await p.screenshot({ path: '/tmp/dc-bio-editing.png' });
    // blur: click on the profile preview heading area
    await p.getByText('Member Since', { exact: false }).first().click({ timeout: 5000 }).catch(()=>{});
    await p.waitForTimeout(2500);
    log('AFTER_BLUR', JSON.stringify((await ed.innerText().catch(()=> '')).slice(0, 200)));
    const btns = await p.evaluate(() => [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')).filter(t=>/save/i.test(t)));
    log('SAVE_BTNS', JSON.stringify(btns));
    const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
    if (await save.count()) { await save.click(); log('save clicked'); await p.waitForTimeout(3000); }
    await p.screenshot({ path: '/tmp/dc-bio-after-blur.png' });

    // clear the accidental private note if it holds the text
    const note = p.locator('textarea[maxlength="256"]').first();
    if (await note.count()) {
      const nv = await note.inputValue().catch(()=> '');
      log('NOTE', JSON.stringify(nv.slice(0,120)));
      if (nv.trim().length) { await note.click(); await note.fill(''); await p.keyboard.press('Tab'); await p.waitForTimeout(1500); log('NOTE_CLEARED'); }
    }

    // close settings, full reload, reopen, read bio contenteditable fresh
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1500);
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await openEditor(p);
    const ed2 = p.locator('[contenteditable="true"][aria-label="Write a brief intro"]').first();
    const saved = (await ed2.count()) ? (await ed2.innerText().catch(()=> '')) : '(no editable)';
    log('RELOADED_BIO', JSON.stringify(saved.slice(0, 220)));
    log('MATCH', saved.trim() === ABOUT);
    const note2 = p.locator('textarea[maxlength="256"]').first();
    log('NOTE_AFTER', JSON.stringify((await note2.count()) ? (await note2.inputValue().catch(()=> '')).slice(0,80) : 'n/a'));
    await p.screenshot({ path: '/tmp/dc-bio-final.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err7.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
