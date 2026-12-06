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
  await page.waitForTimeout(1500)
  // select all across pages if the link is present
  const all = page.getByText(/Select all .* in Primary/i).first()
  if (await all.count()) { await all.click().catch(() => {}); await page.waitForTimeout(2000); console.log('selected all') }
  const btns = await page.evaluate(() => [...document.querySelectorAll('button')].map(b => ({ testid: b.getAttribute('data-testid'), aria: b.getAttribute('aria-label'), title: b.getAttribute('title'), text: (b.innerText || '').trim().slice(0, 20) })).filter(x => (x.testid || x.aria || x.title || x.text)))
  console.log(JSON.stringify(btns.filter(b => /read/i.test((b.testid || '') + (b.aria || '') + (b.title || '') + (b.text || ''))), null, 1))
  // click the mark-as-read control (not mark-as-unread)
  const pick = page.locator('[data-testid="toolbar:read"]').first()
  console.log('mark read count:', await pick.count())
  if (await pick.count()) {
    await pick.click(); await page.waitForTimeout(1500)
    const confirm = page.getByRole('button', { name: 'Mark as read', exact: true }).last()
    console.log('confirm count:', await confirm.count())
    if (await confirm.count()) { await confirm.click(); await page.waitForTimeout(5000); console.log('confirmed mark read') }
  }
  await page.screenshot({ path: '/tmp/proton-markread.png' })
  const txt = await page.evaluate(() => document.body.innerText)
  console.log('unread mentions:', (txt.match(/Unread/g) || []).length)
  await ctx.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
