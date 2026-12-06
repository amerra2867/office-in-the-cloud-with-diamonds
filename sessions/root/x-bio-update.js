// X: update bio for @hexenc3e916, verify by reload.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const BIO = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';
(async () => {
  console.log('BIO_LEN', BIO.length);
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: { width: 1280, height: 900 },
    args: ['--no-sandbox','--lang=en-US','--disable-blink-features=AutomationControlled'],
    env: { ...process.env, DISPLAY: ':99' },
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(8000);
    log('HOME_URL', p.url());
    log('HOME_TEXT', (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0, 300));
    await p.screenshot({ path: '/tmp/x-home.png' });
    if (/login|i\/flow/.test(p.url())) throw new Error('X not logged in');

    await p.goto('https://x.com/settings/profile', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('EDIT_URL', p.url());
    const fields = await p.evaluate(() => [...document.querySelectorAll('input,textarea')].map(e => ({ tag: e.tagName, name: e.name, al: e.getAttribute('aria-label')||'', ph: e.placeholder||'', val: (e.value||'').slice(0,120), vis: !!(e.offsetWidth||e.offsetHeight) })).filter(x=>x.vis));
    log('FIELDS', JSON.stringify(fields).slice(0, 1500));
    const bio = p.locator('textarea[name="description"]').first();
    log('BIO_COUNT', await bio.count());
    if (!(await bio.count())) throw new Error('bio textarea not found');
    const cur = await bio.inputValue();
    log('BIO_CURRENT', JSON.stringify(cur));
    await bio.click();
    await bio.fill(BIO);
    await p.waitForTimeout(800);
    // verify field holds text
    log('BIO_AFTER_FILL', JSON.stringify(await bio.inputValue()));
    await p.screenshot({ path: '/tmp/x-bio-filled.png' });
    const save = p.locator('[data-testid="Profile_Save_Button"]').first();
    log('SAVE_COUNT', await save.count());
    await save.click();
    await p.waitForTimeout(6000);
    log('AFTER_SAVE_URL', p.url());
    await p.screenshot({ path: '/tmp/x-bio-saved.png' });

    // verify by reload of public profile
    await p.goto('https://x.com/hexenc3e916', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(8000);
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('PROFILE_TEXT', txt.slice(0, 700));
    log('BIO_SAVED_ON_PROFILE', txt.includes('linkedin.com/in/dario-paul-3870a5451'));
    await p.screenshot({ path: '/tmp/x-profile-verified.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/x-err.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
