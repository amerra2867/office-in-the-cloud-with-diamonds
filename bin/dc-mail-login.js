#!/usr/bin/env node
// Stepwise Hotmail login probe. Prints JSON only; never secrets.
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')
const cred = require('/home/isomux/identities/discord-bought.json')
const PROFILE = process.env.MAILPROFILE || '/home/isomux/.pw-dc-mail'

const snap = (page) => page.evaluate(() => {
  const t = (document.body && document.body.innerText) || ''
  return {
    url: location.href, title: document.title,
    emailInput: !!document.querySelector('input[type="email"], input[name="loginfmt"]'),
    pwInput: !!document.querySelector('input[type="password"], input[name="passwd"]'),
    codeInput: !!document.querySelector('input[name="otc"], input[id*="otc"], input[aria-label*="code" i]'),
    text: t.replace(/\s+/g, ' ').slice(0, 700),
  }
})

;(async () => {
  const out = { steps: [] }
  let ctx
  try {
    ctx = await chromium.launchPersistentContext(PROFILE, {
      channel: 'chrome', headless: false, viewport: null,
      proxy: { server: 'http://127.0.0.1:8895', bypass: 'res.public.onecdn.static.microsoft,*.static.microsoft' },
      args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
      env: { ...process.env, DISPLAY: ':99' },
    })
    const page = ctx.pages()[0] || (await ctx.newPage())
    page.setDefaultTimeout(30000)
    await page.goto('https://login.live.com/', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(6000)
    out.steps.push({ tag: 'initial', ...(await snap(page)) })

    if ((await snap(page)).emailInput) {
      await page.locator('input[type="email"], input[name="loginfmt"]').first().fill(cred.login_email)
      await page.waitForTimeout(500)
      {
        const c = page.getByRole('button', { name: /^Next$/i }).first()
        if (await c.count().catch(()=>0)) await c.click()
        else await page.locator('#idSIButton9, input[type="submit"], button[type="submit"]').first().click()
      }
      await page.waitForTimeout(8000)
      out.steps.push({ tag: 'after-email', ...(await snap(page)) })
    }

    if ((await snap(page)).pwInput) {
      await page.locator('input[type="password"], input[name="passwd"]').first().fill(cred.email_password)
      await page.waitForTimeout(400)
      {
        const c = page.getByRole('button', { name: /^(Sign in|Next)$/i }).first()
        if (await c.count().catch(()=>0)) await c.click()
        else await page.locator('#idSIButton9, input[type="submit"], button[type="submit"]').first().click()
      }
      await page.waitForTimeout(9000)
      out.steps.push({ tag: 'after-password', ...(await snap(page)) })
    }

    // "Stay signed in?" / protect-account / passkey steps
    for (let i = 0; i < 3; i++) {
      const s = await snap(page)
      if (s.pwInput || s.codeInput || s.emailInput) break
      const txt = s.text.toLowerCase()
      if (txt.includes('stay signed in')) {
        const yes = page.locator('#idSIButton9, button:has-text("Yes")').first()
        if (await yes.count()) { await yes.click().catch(() => {}); await page.waitForTimeout(6000) }
      } else if (txt.includes('protect your account') || txt.includes('keep your account safe') || txt.includes('add an email')) {
        out.steps.push({ tag: 'recovery-gate', ...s }); break
      } else if (txt.includes('passkey')) {
        const skip = page.getByRole('button', { name: /Skip|Not now|Cancel/i }).first()
        if (await skip.count()) { await skip.click().catch(() => {}); await page.waitForTimeout(4000) }
      } else break
    }

    await page.goto('https://outlook.live.com/mail/0/', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.waitForTimeout(15000)
    out.steps.push({ tag: 'outlook', ...(await snap(page)) })
    await page.screenshot({ path: '/tmp/dc-mail-login.png' }).catch(() => {})
  } catch (e) {
    out.error = String((e && e.message) || e).slice(0, 300)
  } finally {
    fs.writeFileSync('/tmp/dc-mail-login.json', JSON.stringify(out, null, 1))
    if (ctx) await ctx.close().catch(() => {})
  }
  console.log(JSON.stringify(out, null, 1))
})()
