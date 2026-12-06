// Inspect Discord profile editor DOM around Bio / About Me.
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
    const r = await p.evaluate(() => {
      const out = { bioEls: [], aboutEls: [], buttons: [], editables: [] };
      const walker = document.querySelectorAll('*');
      walker.forEach(e => {
        if (e.children.length === 0 && /describe yourself like a game character|^Bio$/i.test((e.innerText||'').trim())) {
          const par = e.parentElement ? e.parentElement.parentElement : null;
          out.bioEls.push({ tag: e.tagName, text: e.innerText.trim().slice(0,60), parTag: par ? par.tagName : '', parCls: par ? (par.className||'').toString().slice(0,80) : '', parHTML: par ? par.outerHTML.slice(0, 900) : '' });
        }
      });
      document.querySelectorAll('[contenteditable="true"]').forEach(e => out.editables.push({ tag: e.tagName, al: e.getAttribute('aria-label')||'', cls: (e.className||'').toString().slice(0,60), text: (e.innerText||'').slice(0,80) }));
      document.querySelectorAll('button,[role="button"]').forEach(e => { if (e.offsetWidth) { const t = (e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\s+/g,' '); if (/bio|about/i.test(t)) out.buttons.push({ t, al: e.getAttribute('aria-label')||'' }); } });
      return out;
    });
    console.log(JSON.stringify(r, null, 1).slice(0, 6000));
    await p.screenshot({ path: '/tmp/dc-editor-inspect.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
})();
