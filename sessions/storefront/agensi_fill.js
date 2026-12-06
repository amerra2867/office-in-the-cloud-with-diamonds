// agensi_fill.js — fill the Agensi "New skill" form for the poster skill.
// Prints a per-field report so a miss is visible instead of silently leaving a blank.
const { chromium } = require('/opt/isomux/node_modules/playwright-core');

const NAME = 'Poster Maker with Legible Type';
const SUMMARY = 'Turns a one-line brief into a finished poster or quote card whose words are spelled exactly as written: Pollinations paints only the artwork, HTML/CSS sets the type, Chrome screenshots the result.';
const WHAT = [
  'Generates only the artwork, so no garbled AI lettering reaches the final image',
  'Sets the headline, subtitle, eyebrow and footer in real HTML and CSS',
  'Renders 1080x1350, 1080x1080 or 1200x630 from a small JSON brief',
  'Reuses the generated artwork when only the wording changes, so rewrites are free',
  'Writes the editable poster.html next to the PNG for a last hand fix',
];
const FULL = `## The problem

Ask an image model for "a poster that says OPEN LATE" and you get elegant gibberish. Every word on the deliverable is a coin flip, and the client sees it first.

## How this skill fixes it

It splits the job. **Pollinations paints only the artwork** - no text, no letters, no watermark are appended to the prompt. The words are then composed in **real HTML/CSS** at the exact pixel size of the poster and screenshotted with Chrome. The type is sharp, spelled exactly as written, and swappable: edit the headline in the brief, rerun with \`--no-art\`, and the same artwork is reused instead of being paid for twice.

## What you get

- \`poster.png\` - the finished image at 1080x1350, 1080x1080 or any \`WxH\` you set
- \`art.png\` - the generated artwork on its own, reusable across formats
- \`poster.html\` - the layout, opened and edited in any browser

## What it is for

Social posts, event posters, quote cards, announcement images and link previews - any image where someone will actually read the words.

## Requirements

Node 18+, a Chrome/Chromium binary (playwright-core), and the Pollinations CLI for the artwork (\`npm i -g @pollinations/cli && polli auth login --no-browser\`). Free Pollinations tier works; no key is bundled with this skill and none is needed by Agensi. Set \`art\` to null in the brief to lay type over a flat colour and skip generation entirely.`;
const TECH = `Node 18+. One dependency: playwright-core (uses the system Chrome, or CHROME=/path/to/chrome). Artwork: @pollinations/cli. Files: make-poster.mjs (the generator), SKILL.md (the brief format and palette rules), examples/ (two briefs and their outputs). No server, no database, no network calls except the artwork generation.`;
const REQ_PROMPT = `Make me a poster for our late-night reading room. Headline: "Nothing here is verified. That is the point." Eyebrow: "FIELD NOTE 12 - LLMS.TXT". Footer: "RECEIPTS, NOT ADJECTIVES". Dark, editorial, one green pen on a stack of papers. 1080x1080.`;
const RESULT = `## Summary

Generated the artwork only (a green pen resting on a stack of annotated pages, dark desk, window light), then set the type in HTML over it. Every word is spelled exactly as written in the brief - the model never saw the text.

| Item | Value |
| --- | --- |
| Size | 1080 x 1080 |
| Artwork model | flux (Pollinations) |
| Type | serif headline, letterspaced monospace eyebrow |
| Rebuild without art | 1.2s (artwork reused) |

![result](https://raw.githubusercontent.com/amerra2867/poster-skill/main/examples/audit-poster.png)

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

**Next steps**
- Swap \`title\` alone and rerun with \`--no-art\`: same artwork, new words, no second generation.
- Change \`size\` to \`1200x630\` for the same brief as a link card.
- Edit \`poster.html\` directly if a single line needs nudging.`;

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
  const report = [];
  await page.goto('https://www.agensi.io/dashboard/submit', { waitUntil: 'networkidle', timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3000);

  // files: 0 zip (already uploaded and remembered), 1 logo, 2 screenshots
  const files = page.locator('input[type=file]');
  if (await files.count() === 0 || !(await page.evaluate(() => document.body.innerText.includes('poster-skill.zip')))) {
    await files.nth(0).setInputFiles('/home/isomux/dist/poster-skill.zip');
    await page.waitForTimeout(5000);
    report.push('zip: re-uploaded');
  } else report.push('zip: still attached');
  await files.nth(1).setInputFiles('/home/isomux/dist/poster-logo.png');
  await page.waitForTimeout(2500);
  report.push('logo: set');
  await files.nth(2).setInputFiles(['/home/isomux/projects/poster-skill/examples/audit-poster.png',
                                    '/home/isomux/projects/poster-skill/examples/bar-poster.png']);
  await page.waitForTimeout(4000);
  report.push('screenshots: set');

  const filled = await page.evaluate(({ NAME, SUMMARY, WHAT, FULL, TECH, REQ_PROMPT, RESULT }) => {
    const out = [];
    const setVal = (el, v) => {
      const proto = el.constructor.prototype;
      const d = Object.getOwnPropertyDescriptor(proto, 'value');
      d.set.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const leaf = (txt) => [...document.querySelectorAll('label,h3,h4,span,div,p')]
      .filter(e => e.children.length === 0 && e.innerText.trim().startsWith(txt));
    const fillNear = (txt, v, nth = 0) => {
      const hits = leaf(txt);
      const el = hits[nth];
      if (!el) { out.push(txt + ': label not found'); return false; }
      let box = el;
      for (let i = 0; i < 6 && box; i++) {
        box = box.parentElement;
        const inp = box && [...box.querySelectorAll('input:not([type=file]),textarea')].find(x => x.offsetParent);
        if (inp) { setVal(inp, v); out.push(txt + ': ok'); return true; }
      }
      out.push(txt + ': no input near label');
      return false;
    };
    const byPlaceholder = (ph, v) => {
      const el = [...document.querySelectorAll('input,textarea')].find(x => (x.placeholder || '').startsWith(ph) && x.offsetParent);
      if (!el) { out.push('ph:' + ph + ': miss'); return false; }
      setVal(el, v); out.push('ph:' + ph + ': ok'); return true;
    };
    fillNear('Skill Name', NAME);
    fillNear('Summary', SUMMARY);
    fillNear('Technical details', TECH);
    byPlaceholder('e.g., Turns your notes', WHAT.join('\n'));
    byPlaceholder('Start with the problem', FULL);
    byPlaceholder('e.g., Review this React component', REQ_PROMPT);
    byPlaceholder('## Summary', RESULT);
    out.push('textarea values: ' + [...document.querySelectorAll('textarea')].filter(t=>t.offsetParent).map(t => (t.value || '').length).join(','));
    return out;
  }, { NAME, SUMMARY, WHAT, FULL, TECH, REQ_PROMPT, RESULT });
  report.push(...filled);
  await page.waitForTimeout(1500);

  // features: prefer the repeatable "Add a feature" inputs if they exist
  const addFeat = page.getByRole('button', { name: /add a feature/i });
  if (await addFeat.count()) {
    for (let i = 0; i < WHAT.length; i++) { await addFeat.first().click(); await page.waitForTimeout(300); }
    const featInputs = page.locator('input[placeholder*="feature" i], input[placeholder*="verb" i]');
    const n = await featInputs.count();
    for (let i = 0; i < Math.min(n, WHAT.length); i++) await featInputs.nth(i).fill(WHAT[i]).catch(() => {});
    report.push('features: added ' + Math.min(n, WHAT.length) + ' of ' + WHAT.length);
  }

  // pricing: free
  const free = page.getByText('Free', { exact: true }).first();
  if (await free.count()) { await free.click({ force: true }).catch(() => {}); report.push('pricing: Free clicked'); }

  await page.waitForTimeout(2500);
  await page.screenshot({ path: '/home/isomux/agensi-filled.png', fullPage: true }).catch(() => {});
  const state = await page.evaluate(() => ({
    name: (document.querySelector('h1')?.innerText || '').slice(0, 80),
    text: document.body.innerText.slice(0, 300),
    values: [...document.querySelectorAll('input,textarea')].filter(x => x.offsetParent).map(x => ({ ph: (x.placeholder || '').slice(0, 34), v: (x.value || '').slice(0, 70) })).filter(x => x.v),
  }));
  console.log(report.join('\n'));
  console.log('--- STATE ---');
  console.log(JSON.stringify(state, null, 1));
  await ctx.close();
})();
