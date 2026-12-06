// Discord: Edit Profiles -> About Me -> Save -> reopen and verify.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const ABOUT = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';

async function openEditor(p) {
  await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(1200); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
  await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
  await p.waitForTimeout(2500);
  const edit = p.getByText('Edit Profiles', { exact: false }).first();
  log('EDIT_COUNT', await edit.count());
  await edit.click({ timeout: 15000 });
  await p.waitForTimeout(4000);
}

(async () => {
  console.log('ABOUT_LEN', ABOUT.length);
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
    log('URL', p.url());
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,name:e.name||'',al:e.getAttribute('aria-label')||'',ph:e.placeholder||'',max:e.maxLength,val:(e.value||e.innerText||'').slice(0,150)})));
    log('FIELDS', JSON.stringify(fields).slice(0, 2500));
    await p.screenshot({ path: '/tmp/dc-editor.png' });

    let ta = p.locator('textarea[maxlength="190"]').first();
    if (!(await ta.count())) {
      // fall back: textarea with aria-label mentioning about
      ta = p.locator('textarea[aria-label*="About" i]').first();
    }
    log('TA_COUNT', await ta.count());
    if (!(await ta.count())) throw new Error('About Me textarea not found');
    const cur = await ta.inputValue().catch(()=> '');
    log('CURRENT', JSON.stringify(cur));
    await ta.click();
    await ta.fill('');
    await ta.type(ABOUT, { delay: 6 });
    await p.keyboard.press('Tab');
    await p.waitForTimeout(800);
    log('AFTER_TYPE', JSON.stringify(await ta.inputValue().catch(()=> '')));
    await p.screenshot({ path: '/tmp/dc-about-filled.png' });
    const save = p.getByRole('button', { name: /save changes/i }).first();
    log('SAVE_COUNT', await save.count());
    if (await save.count()) { await save.click(); log('save clicked'); }
    await p.waitForTimeout(4000);
    await p.screenshot({ path: '/tmp/dc-about-saved.png' });

    // verify by fully reopening
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(3000);
    await openEditor(p);
    const ta2 = p.locator('textarea[maxlength="190"]').first();
    const saved = (await ta2.count()) ? await ta2.inputValue().catch(()=> '') : '(no field)';
    log('RELOADED_VALUE', JSON.stringify(saved));
    log('MATCH', saved.trim() === ABOUT);
    await p.screenshot({ path: '/tmp/dc-about-verified.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err3.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
