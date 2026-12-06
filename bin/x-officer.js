#!/usr/bin/env node
// X officer toolkit for @hexenc3e916. Read notifications/search, post, reply.
// Usage:
//   node bin/x-officer.js digest
//   node bin/x-officer.js search "<query>" [--limit 5]
//   node bin/x-officer.js post "<text>"
//   node bin/x-officer.js reply "<tweetUrl>" "<text>"
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const PROFILE = '/home/isomux/.pw-x-5sim-direct'

const [cmd, ...args] = process.argv.slice(2)
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

;(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome', headless: false, viewport: null,
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  })
  const page = ctx.pages()[0] || (await ctx.newPage())
  page.setDefaultTimeout(30000)
  await page.goto('https://x.com/home', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await sleep(8000)
  const body = await page.evaluate(() => document.body.innerText)
  if (body.includes('Sign in to X') || body.includes('Log in')) {
    console.log(JSON.stringify({ error: 'logged_out', url: page.url() }))
    await ctx.close(); process.exit(2)
  }

  const scrapeTweets = async (limit = 5) => {
    return page.evaluate((limit) => {
      const out = []
      for (const a of document.querySelectorAll('article[data-testid="tweet"]')) {
        const text = a.querySelector('[data-testid="tweetText"]')?.innerText || ''
        if (!text) continue
        const user = a.querySelector('[data-testid="User-Name"]')?.innerText || ''
        const time = a.querySelector('time')?.getAttribute('datetime') || ''
        const link = [...a.querySelectorAll('a[href*="/status/"]')].map(x => x.getAttribute('href')).find(Boolean) || ''
        out.push({ text: text.slice(0, 500), user: user.replace(/\n/g, ' ').slice(0, 80), time, url: link ? 'https://x.com' + link : '' })
        if (out.length >= limit) break
      }
      return out
    }, limit)
  }

  if (cmd === 'search') {
    const q = args[0]
    const li = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1], 10) : 5
    await page.goto(`https://x.com/search?q=${encodeURIComponent(q)}&src=typed_query&f=live`, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await sleep(9000)
    console.log(JSON.stringify({ query: q, tweets: await scrapeTweets(li) }, null, 1))
  } else if (cmd === 'digest') {
    await page.goto('https://x.com/notifications/mentions', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await sleep(8000)
    const mentions = await scrapeTweets(10)
    const queries = ['isomux', 'AI agent office', 'agent runbooks']
    const searches = {}
    for (const q of queries) {
      await page.goto(`https://x.com/search?q=${encodeURIComponent(q)}&src=typed_query&f=live`, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await sleep(7000)
      searches[q] = await scrapeTweets(4)
    }
    console.log(JSON.stringify({ now: new Date().toISOString(), mentions, searches }, null, 1))
  } else if (cmd === 'post') {
    const dry = args.includes('--dry')
    const text = args.filter(a => a !== '--dry').join(' ')
    await page.goto('https://x.com/compose/post', { waitUntil: 'domcontentloaded', timeout: 90000 })
    await sleep(6000)
    const box = page.locator('#layers div[data-testid="tweetTextarea_0"][role="textbox"]').last()
    await box.click()
    await page.keyboard.type(text, { delay: 8 })
    await sleep(500)
    const btn = page.locator('#layers [data-testid="tweetButton"]').last()
    const n = await btn.count()
    if (dry) { console.log(JSON.stringify({ dry: true, button: n, enabled: n ? await btn.isEnabled().catch(() => null) : null, text: text.slice(0, 120) })); await ctx.close(); return }
    await btn.click()
    await sleep(6000)
    console.log(JSON.stringify({ posted: true, text: text.slice(0, 120), url: page.url() }))
  } else if (cmd === 'reply') {
    const dry = args.includes('--dry')
    const url = args[0]
    const text = args.filter(a => a !== '--dry').slice(1).join(' ')
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await sleep(7000)
    const reply = page.locator('[data-testid="reply"]').first()
    if (!(await reply.count())) { console.log(JSON.stringify({ error: 'no_reply_button', url })); await ctx.close(); process.exit(1) }
    await reply.click()
    await sleep(2500)
    const box = page.locator('#layers div[data-testid="tweetTextarea_0"][role="textbox"]').last()
    await box.click()
    await page.keyboard.type(text, { delay: 8 })
    await sleep(500)
    const btn = page.locator('#layers [data-testid="tweetButton"]').last()
    const n = await btn.count()
    if (dry) { console.log(JSON.stringify({ dry: true, button: n, enabled: n ? await btn.isEnabled().catch(() => null) : null, text: text.slice(0, 120) })); await ctx.close(); return }
    await btn.click()
    await sleep(6000)
    console.log(JSON.stringify({ replied: true, url, text: text.slice(0, 120) }))
  } else {
    console.log('unknown command')
  }
  await ctx.close()
})().catch(e => { console.error(JSON.stringify({ error: e.message })); process.exit(1) })
