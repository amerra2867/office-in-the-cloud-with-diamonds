#!/usr/bin/env node
// Open newest Discord "Account Disabled" mail, follow Reset Password, set NEWPASS. JSON out, no secrets.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')

;(async () => {
  const NEWPASS = process.env.NEWPASS
  const out = { step: 'start' }
  if (!NEWPASS) throw new Error('NEWPASS missing')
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
    await page.getByText('Account Disabled for Suspicious Activity', { exact: false }).first().click()
    await page.waitForTimeout(8000)
    out.step = 'mail-open'

    const candidates = await page.evaluate(() => [...document.querySelectorAll('a,button,[role="link"]')].map(e=>({tag:e.tagName,text:(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,40),href:e.href||null})).filter(x=>/reset password/i.test(x.text)||/reset/i.test(x.href||'')))
    out.candidates = candidates
    const reset = page.locator('a:has-text("Reset Password"), a:has-text("Reset password")').first()
    out.resetLinkCount = await reset.count()
    if (!out.resetLinkCount) throw new Error('reset link not found')
    await reset.click()
    await page.waitForTimeout(10000)
    // redirect may open a new tab
    let p = page
    const pages = ctx.pages()
    if (pages.length > 1) p = pages[pages.length - 1]
    await p.waitForTimeout(6000)
    out.step = 'reset-page'
    out.url = p.url()

    const form = await p.evaluate(() => ({
      pw: document.querySelectorAll('input[type="password"]').length,
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 300),
    }))
    out.form = form
    if (!form.pw) throw new Error('no password fields: ' + form.text.slice(0, 120))

    const inputs = p.locator('input[type="password"]')
    const n = await inputs.count()
    await inputs.nth(0).fill(NEWPASS)
    if (n > 1) await inputs.nth(1).fill(NEWPASS)
    await p.waitForTimeout(600)
    const btn = p.getByRole('button', { name: /Change Password|Set Password|Reset Password|Continue|Submit/i }).first()
    if (await btn.count()) await btn.click()
    else await p.locator('button[type="submit"]').first().click()
    await p.waitForTimeout(14000)

    out.step = 'after-submit'
    out.urlAfter = p.url()
    out.token = await p.evaluate(() => { const t = localStorage.getItem('token'); return t && t !== 'null' ? 'present' : null })
    out.textAfter = await p.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 400))
    await p.screenshot({ path: '/tmp/dc-reset-after.png' }).catch(() => {})
    out.step = 'done'
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 300)
  } finally {
    fs.writeFileSync('/tmp/dc-reset.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
