const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
;(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct', {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  })
  const page = ctx.pages()[0] || (await ctx.newPage())
  page.setDefaultTimeout(30000)
  await page.goto('https://x.com/notifications', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(12000)
  console.log('url:', page.url())
  console.log('title:', await page.title())
  console.log('text:', (await page.evaluate(() => document.body.innerText)).slice(0, 1500))
  await page.screenshot({ path: '/home/isomux/discord-server/shots/Z0-x-notifications.png' })
  await ctx.close()
})().catch(e => { console.error('ERR', e.message); process.exit(1) })
