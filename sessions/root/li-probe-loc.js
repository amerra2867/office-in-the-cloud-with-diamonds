// Probe location typeahead: does "Remote" exist? No save.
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
    const city = p.locator('input[aria-label="City"]').first();
    log('CITY_COUNT', await p.locator('input[aria-label="City"]').count());
    if (await city.count()) {
      await city.click();
      await city.fill('');
      await city.type('Remote', { delay: 90 });
      await p.waitForTimeout(2500);
      const opts = await p.evaluate(() => {
        const out = [];
        document.querySelectorAll('[role="listbox"] [role="option"], [role="option"], .basic-typeahead__triggered-content li, .search-typeahead-v2__hit').forEach(o => {
          const t = o.innerText.trim().replace(/\s+/g, ' ');
          if (t) out.push(t.slice(0, 80));
        });
        return [...new Set(out)].slice(0, 20);
      });
      log('REMOTE_OPTS', JSON.stringify(opts));
      await p.screenshot({ path: '/tmp/li-loc-remote.png' });
      if (!opts.length) {
        await city.fill('');
        await city.type('United States', { delay: 60 });
        await p.waitForTimeout(2500);
        const o2 = await p.evaluate(() => [...document.querySelectorAll('[role="option"]')].map(o => o.innerText.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 15));
        log('US_OPTS', JSON.stringify(o2));
      }
    }
    // dump the whole visible field set once more
    const f = await p.evaluate(() => {
      const out = [];
      document.querySelectorAll('input, textarea, [contenteditable="true"]').forEach(el => {
        const lab = el.getAttribute('aria-label') || '';
        if (!lab || (el.id || '').startsWith('_R_')) return;
        if (!(el.offsetWidth || el.offsetHeight)) return;
        out.push({ tag: el.tagName, lab, val: (el.value || el.innerText || '').slice(0, 80) });
      });
      return out;
    });
    log('FIELDS', JSON.stringify(f));
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(() => {});
  log('DONE');
})();
