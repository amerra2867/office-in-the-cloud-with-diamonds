#!/usr/bin/env node
// List Discord mails with dates, then open the newest N and dump their body text.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')

;(async () => {
  const out = { step: 'start', mails: [] }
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
    const box = page.locator('input[placeholder*="Search" i], input[aria-label*="Search" i]').first()
    await box.click(); await box.fill('discord account disabled'); await page.keyboard.press('Enter')
    await page.waitForTimeout(12000)

    const list = await page.evaluate(() => {
      const nodes = [...document.querySelectorAll('[role="option"]')]
      return nodes.map(n => ({
        text: (n.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 260),
        label: (n.getAttribute('aria-label') || '').slice(0, 260),
      })).slice(0, 12)
    })
    out.list = list

    // open first 2, dump body and header date
    const opts = page.locator('[role="option"]')
    for (let i = 0; i < Math.min(2, list.length); i++) {
      await opts.nth(i).click()
      await page.waitForTimeout(6000)
      const m = await page.evaluate(() => {
        const t = (document.body.innerText || '').replace(/\s+/g, ' ')
        const metas = [...document.querySelectorAll('[class*="Date"], [title*="20"], time')].map(e => (e.innerText||e.getAttribute('title')||'').trim()).filter(Boolean).slice(0,6)
        return { head: t.slice(0, 1200), metas }
      })
      out.mails.push(m)
      await page.keyboard.press('Escape').catch(() => {})
      await page.waitForTimeout(1200)
    }
    out.step = 'done'
    await page.screenshot({ path: '/tmp/dc-mail-open.png' }).catch(() => {})
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 300)
  } finally {
    fs.writeFileSync('/tmp/dc-mail-open.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
