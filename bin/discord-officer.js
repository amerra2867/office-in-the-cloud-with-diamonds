#!/usr/bin/env node
// Discord officer toolkit: read mentions/messages as Wonroy, post via webhooks or as the user.
// Usage:
//   node bin/discord-officer.js digest [--hours 24]
//   node bin/discord-officer.js send-webhook <channel> <text>
//   node bin/discord-officer.js send-user <channelId> <text>
//   node bin/discord-officer.js whoami
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright')
const fs = require('fs')

const GUILD = '1579029561755173059'
const PROFILE = '/home/isomux/.pw-bought'
const PROXY = 'http://127.0.0.1:8895'
const STATE = '/home/isomux/rowan-watch/discord-officer-state.json'
const WEBHOOKS = '/home/isomux/identities/discord-office-webhooks.json'
const CHANNELS = {
  'silver-lining': '1579029562388385844',
  'sky-bound': '1579029876327972965',
  'earth-bound': '1579029878995558521',
  'storm-watch': '1579029881789087754',
  'new-horizon': '1579029884427182142',
  'alerts': '1579029881789087754',
}

const [cmd, ...args] = process.argv.slice(2)

;(async () => {
  const ctx = await chromium.launchPersistentContext(PROFILE, {
    channel: 'chrome', headless: false, viewport: null,
    proxy: { server: PROXY },
    args: ['--no-sandbox', '--lang=en-US', '--start-maximized'],
    env: { ...process.env, DISPLAY: ':99' },
  })
  const page = ctx.pages()[0] || (await ctx.newPage())
  page.setDefaultTimeout(25000)
  await page.goto('https://discord.com/channels/@me', { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(7000)
  const logged = await page.evaluate(() => { const t = localStorage.getItem('token'); return t && t !== 'null' })
  if (!logged) { console.log(JSON.stringify({ error: 'logged_out' })); await ctx.close(); process.exit(2) }

  const api = async (method, path, body) => {
    const res = await page.evaluate(async ({ method, path, body }) => {
      const t = JSON.parse(localStorage.getItem('token'))
      const r = await fetch('/api/v9' + path, {
        method, headers: { Authorization: t, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      const txt = await r.text()
      let json = null
      try { json = JSON.parse(txt) } catch {}
      return { status: r.status, json, txt: json ? null : txt.slice(0, 200) }
    }, { method, path, body })
    return res
  }

  if (cmd === 'whoami') {
    const me = await api('GET', '/users/@me')
    console.log(JSON.stringify({ id: me.json?.id, username: me.json?.username, global_name: me.json?.global_name, phone: me.json?.phone, verified: me.json?.verified, email: me.json?.email, flags: me.json?.flags, premium_type: me.json?.premium_type, mfa_enabled: me.json?.mfa_enabled }))
  } else if (cmd === 'digest') {
    const hours = parseFloat((args.includes('--hours') ? args[args.indexOf('--hours') + 1] : '24')) || 24
    const since = Date.now() - hours * 3600 * 1000
    const mentions = await api('GET', '/users/@me/mentions?limit=25')
    const mentionRows = (mentions.json || []).map(m => ({
      id: m.id, guild_id: m.guild_id, channel_id: m.channel_id,
      author: m.author?.username, content: (m.content || '').slice(0, 500),
      timestamp: m.timestamp,
    })).filter(m => new Date(m.timestamp).getTime() >= since)
    const channels = {}
    for (const [name, id] of Object.entries(CHANNELS)) {
      if (name === 'alerts') continue
      const msgs = await api('GET', `/channels/${id}/messages?limit=20`)
      channels[name] = (msgs.json || []).filter(m => new Date(m.timestamp).getTime() >= since).map(m => ({
        id: m.id, author: m.author?.username, bot: !!m.author?.bot,
        content: (m.content || '').slice(0, 500), timestamp: m.timestamp,
      })).reverse()
    }
    const out = { now: new Date().toISOString(), guild: GUILD, mentions: mentionRows, channels }
    console.log(JSON.stringify(out, null, 1))
    fs.writeFileSync(STATE, JSON.stringify({ lastDigestAt: new Date().toISOString(), mentionCount: mentionRows.length }, null, 2), { mode: 0o600 })
  } else if (cmd === 'send-webhook') {
    const channel = args[0]
    const text = args.slice(1).join(' ')
    const hooks = JSON.parse(fs.readFileSync(WEBHOOKS, 'utf8')).webhooks
    const key = { 'silver-lining': 'general', 'sky-bound': 'announcements', 'earth-bound': 'deliveries', 'storm-watch': 'alerts', 'alerts': 'alerts' }[channel]
    if (!key || !hooks[key]) { console.log(JSON.stringify({ error: 'no_webhook', channel })); await ctx.close(); process.exit(1) }
    const r = await page.evaluate(async ({ url, text }) => {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ content: text }) })
      return res.status
    }, { url: hooks[key].url, text })
    console.log(JSON.stringify({ posted: r, channel }))
  } else if (cmd === 'send-user') {
    const channelId = args[0]
    const text = args.slice(1).join(' ')
    const r = await api('POST', `/channels/${channelId}/messages`, { content: text })
    console.log(JSON.stringify({ status: r.status, id: r.json?.id, error: r.status >= 400 ? (r.txt || r.json) : undefined }))
  } else {
    console.log('unknown command')
  }
  await ctx.close()
})().catch(e => { console.error(JSON.stringify({ error: e.message })); process.exit(1) })
