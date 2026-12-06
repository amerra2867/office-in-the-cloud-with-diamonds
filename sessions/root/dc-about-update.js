// Discord: set About Me for Wonroy, save, verify by re-opening settings.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const ABOUT = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';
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
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    for (let i = 0; i < 20; i++) { await p.waitForTimeout(1500); const t = await p.evaluate(()=>document.body.innerText).catch(()=>''); if (t.length > 100) break; }
    log('URL', p.url());
    log('BODY', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0, 300));
    await p.screenshot({ path: '/tmp/dc-home.png' });
    if (/login/.test(p.url())) throw new Error('discord not logged in');

    await p.goto('https://discord.com/settings/profile', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(5000);
    log('SETTINGS_URL', p.url());
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({ tag:e.tagName, name:e.name||'', al:e.getAttribute('aria-label')||'', ph:e.placeholder||'', val:(e.value||e.innerText||'').slice(0,120) })));
    log('FIELDS', JSON.stringify(fields).slice(0, 1200));
    await p.screenshot({ path: '/tmp/dc-settings-before.png' });

    // find About Me: textarea with maxlength 190, or by label proximity
    const ta = p.locator('textarea[maxlength="190"]').first();
    const taCount = await ta.count();
    log('TA190', taCount);
    let target = null;
    if (taCount) target = ta;
    else {
      const cand = p.locator('textarea').filter({ has: p.locator('') });
      const all = await p.locator('textarea').count();
      log('TEXTAREAS', all);
      if (all) target = p.locator('textarea').first();
    }
    if (!target) throw new Error('no about textarea');
    log('CURRENT', JSON.stringify(await target.inputValue().catch(()=> '' )));
    await target.click();
    await target.fill('');
    await target.type(ABOUT, { delay: 8 });
    await p.waitForTimeout(800);
    log('AFTER_TYPE', JSON.stringify(await target.inputValue().catch(()=> '')));
    await p.screenshot({ path: '/tmp/dc-about-filled.png' });
    // Save Changes button
    const saveBtn = p.getByRole('button', { name: /save changes/i }).first();
    log('SAVE_COUNT', await saveBtn.count());
    if (await saveBtn.count()) { await saveBtn.click(); log('save clicked'); }
    await p.waitForTimeout(5000);
    await p.screenshot({ path: '/tmp/dc-about-saved.png' });
    log('AFTER_SAVE_BODY', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0, 400));

    // verify: leave settings, return, read field
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(4000);
    await p.goto('https://discord.com/settings/profile', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(5000);
    const ta2 = p.locator('textarea[maxlength="190"]').first();
    const saved = (await ta2.count()) ? await ta2.inputValue().catch(()=> '') : '(no field)';
    log('RELOADED_VALUE', JSON.stringify(saved));
    log('MATCH', saved.trim() === ABOUT);
    await p.screenshot({ path: '/tmp/dc-about-verified.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
