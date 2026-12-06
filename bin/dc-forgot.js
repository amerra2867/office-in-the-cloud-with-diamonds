#!/usr/bin/env node
// Trigger Discord's forgot-password flow for the bought account. Prints JSON, no secrets.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')
const cred = require('/home/isomux/identities/discord-bought.json')

;(async () => {
  const out = { step: 'start' }
  let ctx
  try {
    ctx = await chromium.launchPersistentContext('/home/isomux/.pw-bought', {
      channel: 'chrome', headless: false, viewport: null,
      proxy: { server: 'http://127.0.0.1:8895' },
      args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
      env: { ...process.env, DISPLAY: ':99' },
    })
    const page = ctx.pages()[0] || (await ctx.newPage())
    page.setDefaultTimeout(30000)
    await page.goto('https://discord.com/login', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(9000)

    // account chooser
    const loginBtn = page.getByRole('button', { name: 'Log in', exact: true }).first()
    if (await loginBtn.count().catch(() => 0)) { await loginBtn.click(); await page.waitForTimeout(5000) }

    const forgot = page.locator('a:has-text("Forgot your password"), button:has-text("Forgot your password")').first()
    out.forgotFound = await forgot.count()
    if (!out.forgotFound) throw new Error('no forgot link')
    await forgot.click()
    await page.waitForTimeout(6000)
    out.step = 'form'

    // The forgot form may prefill the email; fill explicitly
    const email = page.locator('input[name="email"], input[type="email"]').first()
    if (await email.count()) { await email.fill(cred.login_email); await page.waitForTimeout(600) }
    const submit = page.locator('button[type="submit"], button:has-text("Send Reset Link")').first()
    await submit.click()
    await page.waitForTimeout(9000)

    out.url = page.url()
    out.text = await page.evaluate(() => (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 500))
    await page.screenshot({ path: '/tmp/dc-forgot.png' }).catch(() => {})
    out.step = 'done'
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 300)
  } finally {
    fs.writeFileSync('/tmp/dc-forgot.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
