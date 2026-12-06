const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
;(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  })
  const page = ctx.pages()[0] || (await ctx.newPage())
  page.setDefaultTimeout(30000)
  await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(9000)
  console.log('url', page.url())
  const info = await page.evaluate(() => ({
    boxes: [...document.querySelectorAll('[data-testid^="tweetTextarea"], div[role="textbox"]')].map(e => ({ testid: e.getAttribute('data-testid'), role: e.getAttribute('role'), text: (e.innerText || '').slice(0, 40), visible: !!(e.offsetWidth || e.offsetHeight) })),
    buttons: [...document.querySelectorAll('[data-testid^="tweetButton"]')].map(e => ({ testid: e.getAttribute('data-testid'), text: (e.innerText || '').trim(), disabled: e.disabled || e.getAttribute('aria-disabled') })),
    text: document.body.innerText.slice(0, 400),
  }))
  console.log(JSON.stringify(info, null, 1))
  await page.screenshot({ path: '/tmp/x-compose.png' })
  await ctx.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
