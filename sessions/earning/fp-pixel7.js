'use strict';
/*
 * fp-pixel7.js — Node-side half of the Pixel 7 consistency patch.
 *
 * Usage inside a register script:
 *
 *   const fp = require('/home/isomux/earning/fp-pixel7.js');
 *   const ctx = await chromium.launchPersistentContext(profile, {
 *     channel: 'chrome', headless: false,
 *     viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625,
 *     isMobile: true, hasTouch: true,
 *     userAgent: fp.UA,                       // must be fp.UA, not a hand-written string
 *     args: ['--no-sandbox', '--lang=en-US', ...fp.GL_FLAGS],
 *     env: { ...process.env, DISPLAY: ':99' },
 *   });
 *   await fp.prepare(ctx);                    // navigator + WebGL patch, before any navigation
 *   const page = ctx.pages()[0] || await ctx.newPage();
 *   await fp.attach(ctx, page);               // UA-CH metadata (model, platformVersion)
 *   await page.goto('https://discord.com/register');
 *
 * Why: the previous flow reported a self-contradicting browser — UA said Chrome/149
 * while UA-CH said 152, UA said "Pixel 7" while UA-CH model was "", UA said Android
 * while navigator.platform said "Linux x86_64", and WebGL did not exist at all.
 */
const path = require('path');

const INIT_PATH = path.join(__dirname, 'fp-pixel7-init.js');

// Must match the installed Chrome major exactly. Chrome 152.0.7977.64 reports the
// REDUCED UA form (Chrome/152.0.0.0) in navigator.userAgent; the full version only
// appears in UA-CH uaFullVersion / fullVersionList.
const UA =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) ' +
  'Chrome/152.0.0.0 Mobile Safari/537.36';

// This box has no /dev/dri, so software rendering is the only way to get a WebGL
// context at all. Without these flags getContext('webgl') returns null.
const GL_FLAGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

// Client Hints. navigator.userAgentData.platform/mobile already follow the UA
// override, but `model` does not get parsed out of the UA string, and
// platformVersion comes back as bare "14". A real Pixel 7 reports both.
const UA_METADATA = {
  platform: 'Android',
  platformVersion: '14.0.0',
  architecture: 'arm',
  bitness: '64',
  model: 'Pixel 7',
  mobile: true,
  fullVersionList: [
    { brand: 'Chromium', version: '152.0.7977.64' },
    { brand: 'Not?A_Brand', version: '24.0.0.0' },
    { brand: 'Google Chrome', version: '152.0.7977.64' },
  ],
  uaFullVersion: '152.0.7977.64',
  wow64: false,
};

/** Install the navigator/WebGL patch. Call once per context, before navigation. */
async function prepare(context) {
  await context.addInitScript({ path: INIT_PATH });
}

/** Pin UA-CH metadata on one page. Call after the page exists, before navigation. */
async function attach(context, page) {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.setUserAgentOverride', {
    userAgent: UA,
    userAgentMetadata: UA_METADATA,
  });
  return cdp;
}

module.exports = { prepare, attach, UA, UA_METADATA, GL_FLAGS, INIT_PATH };
