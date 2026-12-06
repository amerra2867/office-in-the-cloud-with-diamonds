// Discord bio: JS-click the invisible Edit bio button, then fill.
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
    const clicked = await p.evaluate(() => {
      const b = document.querySelector('[aria-label="Edit bio"]');
      if (!b) return false;
      b.click();
      return true;
    });
    log('JS_CLICK', clicked);
    await p.waitForTimeout(2500);
    const d = await p.evaluate(() => ({
      inputs: [...document.querySelectorAll('input,textarea,[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,al:e.getAttribute('aria-label')||'',max:e.maxLength,val:(e.value||e.innerText||'').slice(0,120)})),
      text: document.body.innerText.replace(/\n+/g,' | ').slice(-600),
    }));
    log('INPUTS', JSON.stringify(d.inputs));
    log('TAIL', d.text);
    await p.screenshot({ path: '/tmp/dc-bio-open2.png' });
    const ta = p.locator('textarea').first();
    if (await p.locator('textarea').count()) {
      await ta.click();
      await ta.fill('');
      await ta.type(ABOUT, { delay: 5 });
      await p.waitForTimeout(600);
      log('TYPED_LEN', (await ta.inputValue()).length);
      await p.screenshot({ path: '/tmp/dc-bio-typed3.png' });
      // blur by clicking the Bio heading
      await p.locator('h2', { hasText: 'Bio' }).first().click({ timeout: 5000 }).catch(()=>{});
      await p.waitForTimeout(1800);
      const btns = await p.evaluate(() => [...document.querySelectorAll('button,[role="button"]')].filter(e=>e.offsetWidth).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ')).filter(t=>/save|done|apply|update/i.test(t)));
      log('SAVE_BTNS', JSON.stringify(btns));
      const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
      if (await save.count()) { await save.click(); log('save clicked'); }
      await p.waitForTimeout(3000);
      await p.screenshot({ path: '/tmp/dc-bio-saved3.png' });
    }
    // verify from a fresh page load
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await openEditor(p);
    const txt2 = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('VERIFY_HAS', txt2.includes('Runbooks for other agents'));
    log('SNIP', txt2.slice(txt2.indexOf('Wonroy'), txt2.indexOf('Wonroy') + 380));
    await p.screenshot({ path: '/tmp/dc-bio-verified3.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err6.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
