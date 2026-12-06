#!/usr/bin/env node
// One-shot Discord re-login for .pw-bought. Prints JSON status only; never prints secrets.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')
const cred = require('/home/isomux/identities/discord-bought.json')
const PROFILE = '/home/isomux/.pw-bought'
const OUT = process.argv[2] || '/tmp/discord-relogin.json'
const SHOT = process.argv[3] || '/tmp/discord-relogin.png'

;(async () => {
  const out = { step: 'start' }
  let ctx
  try {
    ctx = await chromium.launchPersistentContext(PROFILE, {
      channel: 'chrome', headless: false, viewport: null,
      proxy: { server: 'http://127.0.0.1:8895' },
      args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
      env: { ...process.env, DISPLAY: ':99' },
    })
    const page = ctx.pages()[0] || (await ctx.newPage())
    page.setDefaultTimeout(30000)
    await page.goto('https://discord.com/login', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(6000)

    const already = await page.evaluate(() => {
      const t = localStorage.getItem('token'); return t && t !== 'null'
    })
    out.alreadyLoggedIn = !!already

    if (!already) {
      out.step = 'fill'
      // dismiss cookie banner if present
      for (const sel of ['button:has-text("Accept All")', 'button:has-text("Accept")']) {
        const b = page.locator(sel).first()
        if (await b.count().catch(() => 0)) { await b.click().catch(() => {}); break }
      }
      const email = page.locator('input[name="email"]').first()
      await email.waitFor({ state: 'visible', timeout: 30000 })
      await email.fill(cred.login_email)
      const pw = page.locator('input[name="password"]').first()
      await pw.fill(cred.password)
      out.step = 'submit'
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button[type="submit"]')][0]
        if (btn) btn.click()
      })
      await page.waitForTimeout(12000)
    }

    out.step = 'post-submit'
    out.url = page.url()
    out.title = await page.title().catch(() => null)

    const probe = await page.evaluate(() => {
      const txt = (document.body.innerText || '').slice(0, 4000)
      const has = (s) => txt.toLowerCase().includes(s)
      return {
        token: !!(localStorage.getItem('token') && localStorage.getItem('token') !== 'null'),
        challenge: /hcaptcha|recaptcha|verify you are human|security check/i.test(txt) || !!document.querySelector('iframe[src*="hcaptcha"], iframe[src*="recaptcha"]'),
        emailVerify: has('verify your email') || has('check your email') || has('verification code') || has('enter the code'),
        invalid: has('invalid login') || has('login or password is invalid') || has('new login location'),
        twofa: has('two-factor') || has('6-digit') || has('authentication code') || has('authenticator'),
        textSnippet: txt.replace(/\s+/g, ' ').slice(0, 400),
      }
    })
    Object.assign(out, probe)
    await page.screenshot({ path: SHOT, fullPage: false }).catch(() => {})
    out.step = 'done'
  } catch (e) {
    out.error = String(e && e.message || e).slice(0, 300)
  } finally {
    try { fs.writeFileSync(OUT, JSON.stringify(out, null, 1)) } catch {}
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
  process.exit(0)
})()
