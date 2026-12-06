// Inspect the intro edit form (no saves).
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/in/dario-paul-3870a5451/edit/intro/', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    log('URL', p.url());
    const f = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('input, textarea, select, [contenteditable="true"]').forEach(el => {
        const lab = el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || el.id || '';
        const lbl = (el.labels && el.labels[0] && el.labels[0].innerText) || '';
        if (out.length < 20 && el.type !== "radio" && !(el.id||"").startsWith("_R_")) out.push({ tag: el.tagName, id: el.id, name: el.name, lab, lbl: lbl.trim(), val: (el.value || el.innerText || '').slice(0, 100), type: el.type, visible: !!(el.offsetWidth || el.offsetHeight) });
      });
      return out;
    });
    log('FIELDS', JSON.stringify(f, null, 1));
    log('BODY', (await p.evaluate(() => document.body.innerText)).replace(/\n+/g, ' | ').slice(0, 900));
    await p.screenshot({ path: '/tmp/li-edit-intro.png' });
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
