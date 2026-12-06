// Login + captcha, then dump the post-captcha page fully (phone gate) and let me act via /tmp/li-action.json.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const CMD = '/tmp/li-cmd.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function grid(p) {
  const bf = p.frames().find(f => /bframe/.test(f.url()));
  if (!bf) return null;
  return await bf.evaluate(() => ({ n: document.querySelectorAll('#rc-imageselect-target td').length })).catch(() => null);
}

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.linkedin-profile', {
    headless: false, channel: 'chrome', viewport: { width: 1280, height: 900 }, timeout: 45000,
    proxy: { server: 'http://127.0.0.1:8899' },
    args: ['--no-first-run', '--no-default-browser-check', '--disable-blink-features=AutomationControlled'],
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(30000);
  try {
    await p.goto('https://www.linkedin.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForTimeout(6000);
    const fr = p.frameLocator('iframe[title*="reCAPTCHA"], iframe[src*="recaptcha"]').first();
    await fr.locator('#recaptcha-anchor').click({ timeout: 15000 }).catch(() => {});
    for (let round = 1; round <= 4; round++) {
      await sleep(5000);
      let g = await grid(p);
      for (let w = 0; !g && w < 5; w++) { await sleep(2000); g = await grid(p); }
      if (!g) { log('NO_GRID'); break; }
      log('ROUND', round, 'n', g.n);
      await p.screenshot({ path: `/tmp/li-x-round${round}.png` });
      try { fs.unlinkSync(CMD); } catch {}
      let cmd = null;
      for (let t = 0; t < 180 && !cmd; t++) { await sleep(1000); try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch {} }
      if (!cmd) { log('NO_CMD'); break; }
      const bf = p.frames().find(f => /bframe/.test(f.url()));
      for (const i of cmd.tiles || []) await bf.locator('#rc-imageselect-target td').nth(i).click({ timeout: 5000 }).catch(()=>{});
      await sleep(1000);
      await bf.locator('#recaptcha-verify-button').click({ timeout: 5000 }).catch(()=>{});
      await sleep(6000);
    }
    // now dump whatever page we are on
    await p.waitForTimeout(3000);
    log('URL', p.url());
    const dump = await p.evaluate(() => ({
      text: document.body.innerText.slice(0, 3000),
      buttons: [...document.querySelectorAll('button, [role="button"], a')].filter(e => e.offsetWidth || e.offsetHeight)
        .map(e => ({ t: (e.innerText||'').trim().replace(/\s+/g,' ').slice(0,70), href: (e.getAttribute('href')||'').slice(0,120) }))
        .filter(x => x.t || x.href),
      inputs: [...document.querySelectorAll('input')].filter(e => e.offsetWidth).map(e => ({ id: e.id, type: e.type, al: e.getAttribute('aria-label')||'', ph: e.placeholder||'' })),
    }));
    log('PAGE', JSON.stringify(dump).slice(0, 5000));
    await p.screenshot({ path: '/tmp/li-x-page.png' });
    fs.writeFileSync('/tmp/li-x-state.json', JSON.stringify({ url: p.url(), ...dump }));
    const c = await ctx.cookies('https://www.linkedin.com');
    log('HAS_LI_AT', c.some(x => x.name === 'li_at'));
    // wait for an action: {"clickText":"Skip"}, {"goto":"https://..."}, or {"done":1}
    try { fs.unlinkSync('/tmp/li-action.json'); } catch {}
    let act = null;
    for (let t = 0; t < 120 && !act; t++) { await sleep(1000); try { act = JSON.parse(fs.readFileSync('/tmp/li-action.json','utf8')); } catch {} }
    log('ACTION', JSON.stringify(act));
    if (act && act.clickText) {
      await p.getByText(act.clickText, { exact: false }).first().click({ timeout: 10000 }).catch(e => log('clickErr', e.message.slice(0,80)));
      await p.waitForTimeout(7000);
      log('AFTER_CLICK_URL', p.url());
      log('AFTER_CLICK_TEXT', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,1500));
      await p.screenshot({ path: '/tmp/li-x-afterclick.png' });
    }
    if (act && act.goto) { await p.goto(act.goto, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{}); await p.waitForTimeout(7000); log('GOTO_URL', p.url()); log('GOTO_TEXT', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,800)); await p.screenshot({ path: '/tmp/li-x-goto.png' }); }
    const c2 = await ctx.cookies('https://www.linkedin.com');
    log('FINAL_LI_AT', c2.some(x => x.name === 'li_at'), 'url', p.url());
  } catch (e) { log('ERR', e.message); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
