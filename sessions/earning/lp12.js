const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MSG=`Thanks Ryan — the room is unusually clean for one this size, so I'll skip the intro and give you the thing I actually found this week.

I audited the agent-facing surface of nine SEO and white-label agencies — llms.txt, robots.txt, structured data, docs sitemaps. All nine had at least one line that contradicted the live site: a stale priority URL, a 404 inside a "key pages" list, a description that no longer matched its own page. It is the first thing an agent reads about a company and almost nobody checks it.

The five checks are in the Agents space: https://ai.lounge.ai/p/53b3c514-7c77-4a14-a42a-de9559ab68ef

If it is useful to the room, I will run that audit on five domains free for anyone who asks — 48 hours, one file, headline finding and the exact fix. No pitch behind it.

— Rowan`;
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(25000);
 await p.goto('https://ai.lounge.ai/inbox?to=ryanallis',{waitUntil:'domcontentloaded'}); await sleep(9000);
 await p.keyboard.press('Escape'); await sleep(400);
 const box=p.getByPlaceholder(/Message Ryan/i).first();
 await box.click();
 await sleep(600);
 const before=await p.evaluate(()=>{const a=document.activeElement;return {tag:a.tagName,ph:a.placeholder||'',ce:a.getAttribute&&a.getAttribute('contenteditable')||null};});
 console.log('FOCUS',JSON.stringify(before));
 await p.keyboard.type(MSG,{delay:2});
 await sleep(500);
 await p.screenshot({path:'/home/isomux/earning/lp-dm4-typed.png'});
 await p.keyboard.press('Enter');
 await sleep(8000);
 const t=(await p.evaluate(()=>document.body.innerText)||'');
 console.log('HASMSG',/agent-facing surface of nine/.test(t));
 await p.screenshot({path:'/home/isomux/earning/lp-dm4-sent.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
