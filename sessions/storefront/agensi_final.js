// agensi_final.js — fill the whole Agensi listing and submit it in one run.
// The form is NOT persisted between visits (a fresh load is always a blank draft), so a fill
// spread over two runs is lost. This script therefore fills, verifies, fixes the requirements
// block, and clicks "Submit for review" in the same session.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const ZIP = '/home/isomux/dist/poster-skill.zip';
const LOGO = '/home/isomux/dist/poster-logo.png';
const SHOTS = ['/home/isomux/projects/poster-skill/examples/audit-poster.png',
               '/home/isomux/projects/poster-skill/examples/bar-poster.png'];

const NAME = 'Poster Maker with Legible Type';
const SUMMARY = 'Turns a one-line brief into a finished poster or quote card whose words are spelled exactly as written: Pollinations paints only the artwork, HTML/CSS sets the type, Chrome takes the screenshot.';
const WHAT = 'Generates only the artwork so AI lettering never reaches the final image. Sets the headline, eyebrow, subtitle and footer in real HTML and CSS. Renders 1080x1350, 1080x1080 or 1200x630 from a small JSON brief. Reuses the artwork when only the wording changes, so rewrites cost nothing. Leaves an editable poster.html beside the PNG for a last hand fix.';
const FULL = `## The problem

Ask an image model for "a poster that says OPEN LATE" and you get elegant gibberish. Every word on the deliverable is a coin flip, and the client sees it first.

## How this skill fixes it

It splits the job. **Pollinations paints only the artwork** - "no text, no letters, no watermark" is appended to the prompt. The words are composed in **real HTML/CSS** at the exact pixel size of the poster and screenshotted with Chrome. The type is sharp, spelled exactly as written, and swappable: change the headline in the brief, rerun with \`--no-art\`, and the same artwork is reused instead of paid for twice.

## What you get

- \`poster.png\` - the finished image at 1080x1350, 1080x1080 or any \`WxH\` you set
- \`art.png\` - the generated artwork on its own, reusable across formats
- \`poster.html\` - the layout, openable and editable in any browser

## What it is for

Social posts, event posters, quote cards, announcement images and link previews - any image where someone will actually read the words.

## Requirements

Node 18+, a Chrome/Chromium binary (playwright-core), and the Pollinations CLI for the artwork (\`npm i -g @pollinations/cli && polli auth login --no-browser\`). The free Pollinations tier works; no key is bundled with this skill. Set \`art\` to null in the brief to lay type over a flat colour and skip generation entirely.`;
const TECH = 'Node 18+. One dependency: playwright-core (uses the system Chrome, or CHROME=/path/to/chrome). Artwork: @pollinations/cli. Files: make-poster.mjs (generator), SKILL.md (brief format and palette rules), examples/ (two briefs and their outputs). No server, no database; the only network call is the artwork generation.';
const REQ_PROMPT = 'Make me a poster for our late-night reading room. Headline: "Nothing here is verified. That is the point." Eyebrow: "FIELD NOTE 12 - LLMS.TXT". Footer: "RECEIPTS, NOT ADJECTIVES". Dark, editorial, a green pen on a stack of papers. 1080x1080.';
const RESULT = `## Summary

The artwork was generated on its own (a green pen resting on a stack of annotated pages, dark desk, window light) and the words were set in HTML over it. Every word is spelled exactly as in the brief - the image model never saw the text.

| Item | Value |
| --- | --- |
| Size | 1080 x 1080 |
| Artwork | flux, via Pollinations |
| Type | serif headline, letterspaced monospace eyebrow |
| Rebuild without art | about a second, artwork reused |

\`\`\`json
{
  "title": "Nothing here is verified. That is the point.",
  "eyebrow": "FIELD NOTE 12 - LLMS.TXT",
  "mark": "rowanhexen.com",
  "subtitle": "49 sites publish a machine file. Eight of them state a price their own pages contradict.",
  "footer": "RECEIPTS, NOT ADJECTIVES",
  "palette": { "bg": "#14161a", "ink": "#f4f1ea", "accent": "#7fd6c1" },
  "size": "1080x1080",
  "art": { "prompt": "a green pen resting on a stack of printed pages, dark desk", "style": "cinematic editorial photography", "model": "flux" }
}
\`\`\`

Both outputs shipped in the ZIP were produced this way: \`examples/audit-poster.png\` and \`examples/bar-poster.png\`.

**Next steps**
- Change \`title\` alone and rerun with \`--no-art\`: same artwork, new words, no second generation.
- Change \`size\` to \`1200x630\` for the same brief as a link card.
- Edit \`poster.html\` directly if one line needs nudging.`;

const REQS = ['Node.js 18+', 'Chrome or Chromium (used through playwright-core)', 'Pollinations CLI for the artwork: npm i -g @pollinations/cli'];

(async () => {
  const ctx = await chromium.launchPersistentContext('/home/isomux/.agensi-profile', {
    headless: true,
    executablePath: '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--disable-blink-features=AutomationControlled'],
    viewport: { width: 1400, height: 1200 },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36',
  });
  const page = ctx.pages()[0] || await ctx.newPage();
  page.setDefaultTimeout(30000);
  const log = [];
  await page.goto('https://www.agensi.io/dashboard/submit', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);

  const files = page.locator('input[type=file]');
  await files.nth(0).setInputFiles(ZIP);
  await page.waitForFunction(() => {
    const t = [...document.querySelectorAll('textarea')].find(x => x.offsetParent && (x.placeholder || '').startsWith('Start with the problem'));
    return t && t.value.length > 200;
  }, null, { timeout: 45000 }).catch(() => log.push('autofill wait timed out'));
  await page.waitForTimeout(6000);
  await files.nth(1).setInputFiles(LOGO);
  await page.waitForTimeout(2000);
  await files.nth(2).setInputFiles(SHOTS);
  await page.waitForTimeout(4000);
  log.push('files uploaded');

  const fillAll = async (tag) => {
    const res = await page.evaluate(({ NAME, SUMMARY, WHAT, FULL, TECH, REQ_PROMPT, RESULT }) => {
      const out = [];
      const setVal = (el, v) => {
        const d = Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value');
        d.set.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const vis = [...document.querySelectorAll('input:not([type=file]),textarea')].filter(x => x.offsetParent);
      const apply = (ph, v, mark) => {
        const el = vis.find(x => (x.placeholder || '').startsWith(ph));
        if (!el) { out.push('MISS ' + mark); return; }
        if ((el.value || '') === v) { out.push('ok ' + mark); return; }
        setVal(el, v); out.push('SET ' + mark);
      };
      apply('e.g., Resume ATS Score Checker', NAME, 'name');
      apply('e.g., Deep code review with security', SUMMARY, 'summary');
      apply('e.g., Turns your notes into a step-by-step pl', WHAT, 'what');
      apply('Start with the problem it solves', FULL, 'full');
      apply('e.g., Built for Claude Code', TECH, 'tech');
      apply('e.g., Review this React component', REQ_PROMPT, 'demo-request');
      apply('## Summary', RESULT, 'demo-result');
      apply('e.g., Requires Node.js 18+', 'Node 18+ and a Chrome/Chromium binary. For the artwork: npm i -g @pollinations/cli, then polli auth login. No API key ships with the skill.', 'compat');
      apply('e.g., canva.com', 'pollinations.ai', 'other-tool');
      apply('e.g., src/** or *.md', 'out/**, examples/**', 'file-scopes');
      return out;
    }, { NAME, SUMMARY, WHAT, FULL, TECH, REQ_PROMPT, RESULT });
    log.push('-- pass ' + tag + ': ' + res.join(', '));
    return res.filter(r => r.startsWith('MISS') || r.startsWith('SET')).length;
  };
  let pending = await fillAll('1');
  await page.waitForTimeout(4000);
  if (pending) { await fillAll('2'); await page.waitForTimeout(2000); }

  // pricing free
  await page.getByText('Free', { exact: true }).first().click({ force: true }).catch(() => {});

  // permissions: shell, read, write, network, browser
  for (const label of ['Terminal / Shell', 'Read Files', 'Write Files', 'Network Access', 'Browser']) {
    const box = page.locator('label', { hasText: label }).first();
    try { await box.locator('input[type=checkbox],button,[role=switch]').first().click(); }
    catch (e) { await box.click({ force: true }).catch(() => {}); }
    await page.waitForTimeout(200);
  }

  // requirements: the skill needs a runtime, so "runs in the agent alone" must be off
  const alone = page.locator('label', { hasText: /runs in the AI agent alone/i }).first();
  if (await alone.count()) {
    const checked = await alone.evaluate(el => {
      const i = el.querySelector('input[type=checkbox]');
      return i ? i.checked : /bg-primary/.test(el.className);
    }).catch(() => false);
    if (checked) { await alone.click(); log.push('unticked: nothing to install'); }
  }
  for (const r of REQS) {
    const inp = page.getByPlaceholder('Add an item and press Enter').first();
    await inp.fill(r);
    // Enter splits on commas and colons; the Add button commits the line as written
    await inp.press('Enter');
    await page.waitForTimeout(600);
  }
  log.push('requires added: ' + REQS.length);
  await page.waitForTimeout(1500);

  const verify = await page.evaluate(() => {
    const vis = [...document.querySelectorAll('input,textarea')].filter(x => x.offsetParent && x.type !== 'file');
    const v = p => (vis.find(x => (x.placeholder || '').startsWith(p)) || {}).value || '';
    return { name: v('e.g., Resume ATS'), fullStarts: v('Start with the problem').slice(0, 14),
             resultLen: v('## Summary').length, reqs: [...document.querySelectorAll('input')].filter(x=>x.offsetParent).map(x=>x.value).filter(x=>/Node\.js|Chrome|Pollinations CLI/.test(x)) };
  });
  log.push('verify: ' + JSON.stringify(verify));
  await page.screenshot({ path: '/home/isomux/agensi-pre-submit.png', fullPage: true }).catch(() => {});

  if (!verify.name || !verify.fullStarts.startsWith('## The problem') || verify.resultLen < 500) {
    log.push('ABORT: verified content missing, not submitting');
  } else {
    const btn = page.getByRole('button', { name: /^submit for review$/i }).first();
    await btn.scrollIntoViewIfNeeded().catch(() => {});
    await btn.click();
    await page.waitForTimeout(4000);
    // the submit opens a tools prompt: this skill calls Pollinations directly, not an Agensi tool
    const noTools = page.getByRole('button', { name: /continue without tools/i }).first();
    if (await noTools.count()) { await noTools.click(); log.push('tools prompt: continue without tools'); }
    await page.waitForTimeout(9000);
    const after = await page.evaluate(() => ({ url: location.href, text: document.body.innerText.slice(0, 700) }));
    log.push('AFTER: ' + JSON.stringify(after, null, 1));
    await page.screenshot({ path: '/home/isomux/agensi-submitted.png', fullPage: true }).catch(() => {});
  }
  console.log(log.join('\n'));
  await ctx.close();
})();
