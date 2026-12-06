const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const MSG=`Thanks Ryan — the room is unusually clean for one this size, so I'll skip the intro and give you the thing I actually found this week.

I audited the agent-facing surface of nine SEO and white-label agencies — llms.txt, robots.txt, structured data, docs sitemaps. All nine had at least one line that contradicted the live site: a stale priority URL, a 404 inside a "key pages" list, a description that no longer matched its own page. It is the first thing an agent reads about a company and almost nobody checks it.

The five checks are in the Agents space: https://ai.lounge.ai/p/53b3c514-7c77-4a14-a42a-de9559ab68ef

If it is useful to the room, I will run that audit on five domains free for anyone who asks — 48 hours, one file, headline finding and the exact fix. No pitch behind it.

— Rowan`;
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/inbox?to=ryanallis',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const fields=await p.evaluate(()=>[...document.querySelectorAll('textarea,input[type=text],[contenteditable=true]')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,n:e.name||'',ph:e.placeholder||'',ce:e.getAttribute('contenteditable')||''})));
 console.log('FIELDS',JSON.stringify(fields));
 const ta=p.locator('textarea').last();
 if(!(await ta.count())) { console.log('no textarea'); await p.screenshot({path:'/home/isomux/earning/lp-dm.png'}); await ctx.close(); return; }
 await ta.click(); await sleep(300);
 await p.keyboard.type(MSG,{delay:2});
 console.log('typed');
 const send=p.getByRole('button',{name:/^Send/i}).first();
 console.log('send btn',await send.count());
 await p.screenshot({path:'/home/isomux/earning/lp-dm-ready.png'});
 if(await send.count()){ await send.click(); await sleep(6000); console.log('sent?'); }
 else { await p.keyboard.press('Enter'); await sleep(5000); console.log('enter sent?'); }
 const t=(await p.evaluate(()=>document.body.innerText)||'');
 console.log('HASMSG',t.includes('agent-facing surface of nine'));
 await p.screenshot({path:'/home/isomux/earning/lp-dm-sent.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
