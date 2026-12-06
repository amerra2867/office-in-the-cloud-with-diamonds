const { chromium } = require('/opt/isomux/node_modules/playwright-core')
const PROFILE = '/home/isomux/.proton-profile'
;(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    headless: true, executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1000 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  })
  const page = ctx.pages()[0] || await ctx.newPage()
  page.setDefaultTimeout(45000)
  await page.goto('https://mail.proton.me/u/1/inbox', { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid^="message-item:"]')].filter(e => !/:undefined$/.test(e.getAttribute('data-testid'))).length >= 3, null, { timeout: 60000 }).catch(() => {})
  await page.waitForTimeout(3000)
  await page.locator('[data-testid="toolbar:select-all-checkbox"]').click()
  await page.waitForTimeout(2000)
  const info = await page.evaluate(() => ({
    toolbar: [...document.querySelectorAll('[data-testid^="toolbar:"], [data-testid^="list:"], button')].map(e => ({ testid: e.getAttribute('data-testid'), text: (e.innerText || '').trim().slice(0, 40), aria: e.getAttribute('aria-label') })).filter(x => x.testid || x.aria || x.text).slice(0, 50),
    banner: document.body.innerText.match(/All .* selected|Select all .*/i)?.[0] || null,
  }))
  console.log(JSON.stringify(info, null, 1).slice(0, 4000))
  await page.screenshot({ path: '/tmp/proton-selected.png' })
  await ctx.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
