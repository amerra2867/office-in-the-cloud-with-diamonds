// qp_register.js — fill the QuantumProxies register form and report what happens next.
//   node qp_register.js --email=x --password=y [--drag=px] [--submit]
// With --drag it performs a human-like horizontal drag of that many px on the slider first.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const arg = (name, def = null) => {
  const hit = process.argv.find((a) => a.startsWith('--' + name + '='));
  return hit ? hit.slice(name.length + 3) : def;
};

(async () => {
  const email = arg('email');
  const password = arg('password');
  const drag = parseInt(arg('drag', '0'), 10);
  const submit = process.argv.includes('--submit');

  const ctx = await chromium.launchPersistentContext('/home/isomux/.qp-profile', {
    headless: false,
    executablePath: '/usr/bin/google-chrome',
    env: { ...process.env, DISPLAY: ':99' },
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled', '--start-maximized'],
    viewport: null,
    userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || (await ctx.newPage());
  page.setDefaultTimeout(45000);
  await page.goto('https://app.quantumproxies.io/register', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(5000);

  // Cookie banner
  for (const t of ['Accept all', 'Necessary only']) {
    const b = page.getByText(t, { exact: true }).first();
    if (await b.count()) { try { await b.click({ timeout: 3000 }); } catch (e) {} break; }
  }

  if (email) await page.locator('input[type=email], input[name*=email i], input[placeholder*=Email i]').first().fill(email);
  const pw = page.locator('input[type=password]');
  const n = await pw.count();
  if (password && n >= 1) await pw.nth(0).fill(password);
  if (password && n >= 2) await pw.nth(1).fill(password);

  if (drag > 0) {
    const coords = await page.evaluate(() => {
      const label = [...document.querySelectorAll('div,span,p')].find((e) => (e.textContent || '').trim() === 'Slide the piece into the gap');
      if (!label) return null;
      // handle = the small square sibling before the label, inside the track
      const track = label.parentElement;
      const cands = [...track.children].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 20 && r.width < 90 && r.height > 20);
      const r = cands[0] || track.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    });
    if (!coords) { console.log('NO HANDLE BOX'); await ctx.close(); return; }
    const sx = coords.x + coords.w / 2;
    const sy = coords.y + coords.h / 2;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(sx + (drag * i) / steps, sy + (Math.random() - 0.5) * 0.8);
      await page.waitForTimeout(18);
    }
    await page.mouse.up();
    await page.waitForTimeout(2500);
  }

  if (submit) {
    const b = page.getByText('Sign Up', { exact: true }).last();
    if (await b.count()) await b.click({ timeout: 8000 });
    else await page.locator('button[type=submit]').first().click({ timeout: 8000 });
    await page.waitForTimeout(7000);
  }

  const text = (await page.evaluate(() => document.body.innerText || '')).replace(/\n{2,}/g, '\n').slice(0, 1200);
  const shot = '/tmp/qp-reg-' + Date.now() + '.png';
  await page.screenshot({ path: shot });
  console.log('URL', page.url());
  console.log('SHOT', shot);
  console.log('--- TEXT ---');
  console.log(text);
  await ctx.close();
})();
