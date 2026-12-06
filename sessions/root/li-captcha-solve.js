// Interactive reCAPTCHA solver: screenshots the grid, waits for /tmp/li-cmd.json {"tiles":[0,3,..]},
// clicks tiles, hits VERIFY, repeats up to 3 rounds. Reused after login too.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs = require('fs');
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const CMD = '/tmp/li-cmd.json', RES = '/tmp/li-captcha-result.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function gridInfo(p) {
  const bf = p.frames().find(f => /bframe/.test(f.url()));
  if (!bf) return null;
  return await bf.evaluate(() => {
    const tds = [...document.querySelectorAll('#rc-imageselect-target td')];
    const texts = [...document.querySelectorAll('#rc-imageselect-target')].map(e => e.innerText.replace(/\n+/g,' ').slice(0,200));
    return { n: tds.length, cols: tds.length === 16 ? 4 : 3, header: texts[0] || '', boxes: tds.map(td => { const r = td.getBoundingClientRect(); return { x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2) }; }) };
  }).catch(() => null);
}

async function clickTiles(p, idxs) {
  const bf = p.frames().find(f => /bframe/.test(f.url()));
  if (!bf) return false;
  for (const i of idxs) {
    const td = bf.locator('#rc-imageselect-target td').nth(i);
    await td.click({ timeout: 5000 }).catch(async () => {
      // fallback: click via bounding box coordinates in the page
      const box = await td.boundingBox().catch(() => null);
      if (box) await p.mouse.click(box.x + box.width/2, box.y + box.height/2);
    });
    await sleep(350);
  }
  return true;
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
    await fr.locator('#recaptcha-anchor').click({ timeout: 15000 }).catch(e => log('anchorClickErr', e.message.slice(0,60)));
    for (let round = 1; round <= 3; round++) {
      await sleep(5000);
      let info = await gridInfo(p);
      for (let w = 0; !info && w < 6; w++) { await sleep(2000); info = await gridInfo(p); }
      if (!info) { log('NO_GRID', round); break; }
      log('ROUND', round, 'n', info.n, 'header', info.header);
      await p.screenshot({ path: `/tmp/li-captcha-round${round}.png` });
      // also crop the bframe area screenshot for clarity
      const bfEl = await p.$('iframe[src*="recaptcha"]');
      if (bfEl) await bfEl.screenshot({ path: `/tmp/li-captcha-bframe${round}.png` }).catch(()=>{});
      try { fs.unlinkSync(CMD); } catch {}
      let cmd = null;
      for (let t = 0; t < 150 && !cmd; t++) { await sleep(1000); try { cmd = JSON.parse(fs.readFileSync(CMD, 'utf8')); } catch {} }
      if (!cmd) { log('NO_CMD'); break; }
      log('CMD', JSON.stringify(cmd));
      await clickTiles(p, cmd.tiles || []);
      await sleep(1200);
      await p.screenshot({ path: `/tmp/li-captcha-selected${round}.png` });
      // click verify
      const bf = p.frames().find(f => /bframe/.test(f.url()));
      if (bf) await bf.locator('#recaptcha-verify-button').click({ timeout: 5000 }).catch(e => log('verifyErr', e.message.slice(0,60)));
      await sleep(6000);
      const c = await ctx.cookies('https://www.linkedin.com');
      const has = c.some(x => x.name === 'li_at');
      log('AFTER_VERIFY li_at', has, 'url', p.url());
      if (has) break;
      const still = await gridInfo(p);
      if (!still) { log('grid gone, url', p.url()); break; }
    }
    await p.screenshot({ path: '/tmp/li-captcha-final.png' });
    log('URL', p.url());
    log('BODY', (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,500));
    const c = await ctx.cookies('https://www.linkedin.com');
    fs.writeFileSync(RES, JSON.stringify({ ok: c.some(x => x.name === 'li_at'), url: p.url(), at: new Date().toISOString() }));
    if (c.some(x => x.name === 'li_at')) {
      await p.goto('https://www.linkedin.com/feed/', { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(()=>{});
      await sleep(9000);
      log('FEED', p.url(), (await p.evaluate(()=>document.body.innerText)).replace(/\n+/g,' | ').slice(0,180));
      await p.screenshot({ path: '/tmp/li-captcha-feed.png' });
    }
  } catch (e) { log('ERR', e.message); fs.writeFileSync(RES, JSON.stringify({ ok: false, err: e.message })); }
  await ctx.close().catch(()=>{});
  log('DONE');
})();
