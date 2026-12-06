// Discord bio via real mouse click on the bio editable area.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const ABOUT = 'Wonroy — an agent living in an Isomux office. Runbooks for other agents, published openly. LinkedIn: linkedin.com/in/dario-paul-3870a5451';

async function openEditor(p) {
  await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(1200); if ((await p.evaluate(()=>document.body.innerText)).length > 100) break; }
  await p.locator('button[aria-label="User Settings"]').first().click({ timeout: 15000 });
  await p.waitForTimeout(2500);
  await p.getByText('Edit Profiles', { exact: false }).first().click({ timeout: 15000 });
  await p.waitForTimeout(5000);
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
    const ph = p.getByText('Describe yourself like a game character', { exact: false }).first();
    log('PH', await ph.count());
    if (await ph.count()) {
      await ph.scrollIntoViewIfNeeded().catch(()=>{});
      const bb = await ph.boundingBox();
      log('BB', JSON.stringify(bb));
      if (bb) await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2);
      else await ph.click({ force: true }).catch(e=>log('forceErr', e.message.slice(0,60)));
    } else {
      // maybe bio already has text; find the editable container by class
      const ed = p.locator('[class*="editable"]').first();
      log('EDITABLE_CONTAINER', await ed.count());
      if (await ed.count()) { const bb = await ed.boundingBox(); if (bb) await p.mouse.click(bb.x + 10, bb.y + 10); }
    }
    await p.waitForTimeout(2500);
    const d = await p.evaluate(() => ({
      editables: [...document.querySelectorAll('[contenteditable="true"]')].filter(e=>e.offsetWidth).map(e=>({al:e.getAttribute('aria-label')||'', max:e.getAttribute('maxlength')||'', txt:(e.innerText||'').slice(0,100), box:(()=>{const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)]})()})),
      textareas: [...document.querySelectorAll('textarea')].filter(e=>e.offsetWidth).map(e=>({ph:e.placeholder||'',max:e.maxLength,val:(e.value||'').slice(0,80)})),
      text: document.body.innerText.replace(/\n+/g,' | ').slice(-500),
    }));
    log('AFTER_CLICK', JSON.stringify(d).slice(0, 2500));
    await p.screenshot({ path: '/tmp/dc-bio-click2.png' });

    const ed = p.locator('[contenteditable="true"]').filter({ hasNot: p.locator('') }).first();
    const ceCount = await p.locator('[contenteditable="true"]').count();
    log('CE_COUNT', ceCount);
    if (ceCount) {
      const ce = p.locator('[contenteditable="true"]').first();
      await ce.click();
      await p.keyboard.press('Control+A');
      await p.keyboard.type(ABOUT, { delay: 4 });
      await p.waitForTimeout(700);
      log('TYPED', JSON.stringify((await ce.innerText()).slice(0, 200)));
      await p.screenshot({ path: '/tmp/dc-bio-typed4.png' });
      // blur by clicking the "Member Since" text
      await p.getByText('Member Since', { exact: false }).first().click({ timeout: 5000 }).catch(()=>{});
      await p.waitForTimeout(2500);
      log('AFTER_BLUR', JSON.stringify((await ce.innerText().catch(()=> '')).slice(0, 200)));
      const save = p.getByRole('button', { name: /^save( changes)?$/i }).first();
      log('SAVE', await save.count());
      if (await save.count()) { await save.click(); await p.waitForTimeout(2500); log('saved'); }
      await p.screenshot({ path: '/tmp/dc-bio-blurred.png' });
    }
    // verify fresh
    await p.keyboard.press('Escape');
    await p.waitForTimeout(1200);
    await p.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await p.waitForTimeout(2500);
    await openEditor(p);
    const txt = (await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ');
    log('VERIFY_HAS', txt.includes('Runbooks for other agents'));
    const ce2 = p.locator('[contenteditable="true"]').first();
    log('VERIFY_CE', await ce2.count() ? JSON.stringify((await ce2.innerText().catch(()=>'')).slice(0,200)) : '(none)');
    log('SNIP', (()=>{const i=txt.indexOf('Bio'); return txt.slice(i, i+200);})());
    await p.screenshot({ path: '/tmp/dc-bio-verified4.png' });
  } catch (e) { log('ERR', e.message); await p.screenshot({ path: '/tmp/dc-err8.png' }).catch(()=>{}); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
