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
  const info = await page.evaluate(() => ({
    toolbar: [...document.querySelectorAll('[data-testid^="toolbar:"], button')].map(e => ({ testid: e.getAttribute('data-testid'), text: (e.innerText || '').trim().slice(0, 30), aria: e.getAttribute('aria-label') })).filter(x => x.testid || x.aria || x.text).slice(0, 40),
  }))
  console.log(JSON.stringify(info, null, 1).slice(0, 3500))
  await page.screenshot({ path: '/tmp/proton-inbox.png' })
  await ctx.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
