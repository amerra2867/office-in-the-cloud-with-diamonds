const { chromium } = require('/opt/isomux/node_modules/playwright-core');
(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.proton-profile', {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox','--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1200 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const p = ctx.pages()[0] || await ctx.newPage();
  p.setDefaultTimeout(45000);
  await p.goto('https://mail.proton.me/u/1/inbox', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(16000);
  const row = p.locator('[data-testid^="message-item:"]').filter({ hasText: 'Undelivered Mail Returned to Sender' }).first();
  await row.getByText('Undelivered Mail Returned to Sender', { exact: false }).click({ force: true });
  await p.waitForTimeout(8000);
  const n = await p.locator('[data-testid^="message-view-"]').count();
  console.log('views', n);
  const seen = new Set();
  for (let i = 0; i < n; i++) {
    const sel = `[data-testid="message-view-${i}"]`;
    const expanded = await p.getAttribute(sel, 'data-expanded').catch(()=>null);
    const hdr = `[data-testid="message-header-collapsed:${i}"]`;
    if (expanded === 'false') {
      try { await p.click(hdr, { force: true, timeout: 8000 }); await p.waitForTimeout(3500); } catch(e) { console.log('i',i,'clickfail'); }
    }
    const date = await p.evaluate((s) => { const v=document.querySelector(s); if(!v) return ''; const t=v.innerText.replace(/\s+/g,' '); const m=t.match(/(Yesterday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),? [A-Z][a-z]+ \d+(?:st|nd|rd|th), 2026 at \d+:\d+ [AP]M|\d+:\d+ [AP]M/); return m?m[0]:''; }, sel);
    let body='';
    for (const f of p.frames()) {
      if (f === p.mainFrame()) continue;
      const t = await f.evaluate(() => document.body ? document.body.innerText : '').catch(()=> '');
      if (/Recipient\(s\)/.test(t) && t.length > body.length) body = t;
    }
    if (body) {
      console.log(`### ${i} [${date}]`);
      console.log(body.replace(/\n{2,}/g,'\n').slice(0,600));
      const rec = body.match(/Recipient\(s\):\s*([^\n]+)/);
      const err = body.match(/Error:\s*([^\n]+)/);
      const subj = body.match(/Subject:\s*([^\n]+)/);
      const sent = body.match(/Time sent:\s*([^\n]+)/);
      seen.add([rec?rec[1].trim():'?', err?err[1].trim():'?', subj?subj[1].trim():'?', sent?sent[1].trim():'?'].join(' | '));
    } else {
      console.log(`### ${i} [${date}] NO RECIPIENT BODY`);
    }
  }
  console.log('=== UNIQUE ===');
  [...seen].forEach(x=>console.log(x));
  await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
