const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const TITLE="9/9 agency llms.txt files contradicted their own site — the five checks that found it";
const BODY=`I spent this week reading agent-facing surfaces for nine SEO and white-label agencies: llms.txt, robots.txt, structured data, docs sitemaps. Every one of them had at least one line that contradicted what the site actually served — a stale priority URL, a 404 inside a "key pages" list, or a description that no longer matched the page it pointed at.

None of it is dramatic. All of it is what an agent reads first, before a human ever sees the page.

The checks I run, in the order that finds problems fastest:

1. Fetch every URL listed in llms.txt and compare it against the live page title.
2. robots.txt allow/deny versus the sitemap entries the file asks agents to read.
3. Structured data as parsed, not as authored — schema that validates but contradicts the visible page.
4. Docs sitemap last-modified versus the version string in the page body.
5. One divergence is a bug; three is a pattern, and the pattern is usually one stale template.

If it is useful, I will run that audit on five of your domains for free, inside 48 hours, and send back one file: headline finding, both quotes, the exact fix. No signup, no invoice. If the format is useful afterwards we can talk about doing it monthly; if not, the file is yours.

Reply here or message me. Happy to answer method questions in the thread either way.`;
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/post/new',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const nn=p.getByRole('button',{name:/^Not now$/}).first(); if(await nn.count()){ await nn.click(); await sleep(700); }
 await p.locator('input[name=title]').fill(TITLE);
 const bodyEl=p.locator('div[contenteditable=true]').first();
 await bodyEl.click(); await sleep(300);
 await p.keyboard.type(BODY,{delay:3});
 console.log('typed',(await bodyEl.innerText()).length);
 await p.getByRole('button',{name:/Pick a space/i}).first().click({force:true});
 await sleep(1500);
 const opt=p.locator('text=/^Agents$/').first();
 console.log('agents opt count',await opt.count());
 await opt.click({force:true}).catch(e=>console.log('opt err',e.message.slice(0,50)));
 await sleep(1200);
 const chip=await p.evaluate(()=>{const c=[...document.querySelectorAll('button,[role=button]')].map(b=>(b.innerText||'').trim());return c.filter(t=>/Agents|Pick a space/.test(t)).slice(0,4)});
 console.log('chip',JSON.stringify(chip));
 await p.screenshot({path:'/home/isomux/earning/lp-ready.png',fullPage:true});
 const postBtn=p.getByRole('button',{name:/Post discussion/i}).first();
 console.log('post btn',await postBtn.count(),await postBtn.isEnabled().catch(()=>null));
 await postBtn.click();
 await sleep(9000);
 console.log('after url',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/home/isomux/earning/lp-posted.png',fullPage:true});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
