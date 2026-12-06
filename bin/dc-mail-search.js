#!/usr/bin/env node
// Search the Reaper Mission Hotmail for mail matching a query and list results.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')
const q = process.argv[2] || 'discord'

;(async () => {
  const out = { q, step: 'start' }
  let ctx
  try {
    ctx = await chromium.launchPersistentContext('/home/isomux/.pw-hotmail', {
      channel: 'chrome', headless: false, viewport: null,
      proxy: { server: 'http://127.0.0.1:8895', bypass: 'res.public.onecdn.static.microsoft,*.static.microsoft' },
      args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
      env: { ...process.env, DISPLAY: ':99' },
    })
    const page = ctx.pages()[0] || (await ctx.newPage())
    page.setDefaultTimeout(30000)
    await page.goto('https://outlook.live.com/mail/0/', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(14000)
    out.step = 'inbox'
    out.title = await page.title()

    // Find the search box
    const box = page.locator('input[placeholder*="Search" i], input[aria-label*="Search" i], [role="searchbox"]').first()
    out.searchBox = await box.count()
    if (out.searchBox) {
      await box.click()
      await box.fill(q)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(11000)
    }
    out.step = 'results'
    const rows = await page.evaluate(() => {
      const items = []
      const nodes = document.querySelectorAll('[role="option"], [role="listbox"] [role="option"], [data-convid]')
      for (const n of nodes) {
        const t = (n.innerText || '').replace(/\s+/g, ' ').trim()
        if (t) items.push({ t: t.slice(0, 200), id: n.getAttribute('data-convid') || null })
      }
      return items.slice(0, 20)
    })
    out.rows = rows
    out.step = 'done'
    await page.screenshot({ path: '/tmp/dc-mail-search.png' }).catch(() => {})
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 300)
  } finally {
    fs.writeFileSync('/tmp/dc-mail-search.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
