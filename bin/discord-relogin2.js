#!/usr/bin/env node
// Discord re-login v2: handles the account-chooser screen. Prints JSON, never secrets.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')
const cred = require('/home/isomux/identities/discord-bought.json')
const PROFILE = '/home/isomux/.pw-bought'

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
    await page.waitForTimeout(9000)

    // Account chooser: click the first "Log in" (re-auth for the saved account)
    const chooser = await page.evaluate(() => (document.body.innerText || '').includes('Choose an account'))
    out.chooser = chooser
    if (chooser) {
      out.step = 'chooser'
      const btn = page.getByRole('button', { name: 'Log in', exact: true }).first()
      if (await btn.count()) await btn.click()
      else await page.locator('button:has-text("Log in")').first().click()
      await page.waitForTimeout(6000)
    }

    out.urlAfterChooser = page.url()
    const state = await page.evaluate(() => ({
      emailInput: !!document.querySelector('input[name="email"]'),
      pwInput: !!document.querySelector('input[name="password"]'),
      token: !!(localStorage.getItem('token') && localStorage.getItem('token') !== 'null'),
      text: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 500),
    }))
    Object.assign(out, { probeAfterChooser: state })

    if (state.emailInput) {
      await page.locator('input[name="email"]').first().fill(cred.login_email)
      await page.waitForTimeout(800)
    }
    if (await page.locator('input[name="password"]').count()) {
      out.step = 'password'
      await page.locator('input[name="password"]').first().fill(cred.password)
      await page.waitForTimeout(500)
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll('button[type="submit"]')][0]
        if (btn) btn.click()
      })
      await page.waitForTimeout(14000)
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
        emailVerify: has('verify your email') || has('check your email') || has('verification code') || has('enter the code') || has('we sent a code'),
        invalid: has('invalid login') || has('login or password is invalid'),
        newLocation: has('new login location') || has('unusual activity') || has('suspicious'),
        twofa: has('two-factor') || has('6-digit') || has('authenticator') || has('authentication code'),
        phoneGate: has('add a phone') || has('verify your phone'),
        textSnippet: txt.replace(/\s+/g, ' ').slice(0, 600),
      }
    })
    Object.assign(out, probe)
    await page.screenshot({ path: '/tmp/discord-relogin2.png' }).catch(() => {})
    out.step = 'done'
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 400)
  } finally {
    fs.writeFileSync('/tmp/discord-relogin2.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
