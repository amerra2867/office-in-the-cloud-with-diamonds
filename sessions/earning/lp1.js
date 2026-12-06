const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/home',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('url',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('HEAD',t.slice(0,200).replace(/\n/g,' | '));
 const ctrls=await p.evaluate(()=>[...document.querySelectorAll('a,button,[role=button]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,txt:(e.innerText||'').trim().slice(0,24),href:(e.getAttribute('href')||'').slice(0,40),al:e.getAttribute('aria-label')||''})).filter(o=>o.txt||o.al).slice(0,30));
 console.log('CTRLS',JSON.stringify(ctrls));
 await p.screenshot({path:'/home/isomux/earning/lp-home.png'});
 const post=p.locator('a,button').filter({hasText:/^Post$/}).first();
 console.log('post count',await post.count());
 if(await post.count()){
   await post.click({force:true}).catch(e=>console.log('clickerr',e.message.slice(0,60)));
   await sleep(5000);
   console.log('after post url',p.url());
   const t2=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   console.log('T2',t2.slice(0,300).replace(/\n/g,' | '));
   const fields=await p.evaluate(()=>[...document.querySelectorAll('textarea,input,[contenteditable=true]')].filter(i=>i.offsetWidth).map(i=>({t:i.tagName,al:i.getAttribute('aria-label')||'',ph:i.placeholder||'',ce:i.getAttribute('contenteditable')})));
   console.log('FIELDS',JSON.stringify(fields));
   await p.screenshot({path:'/home/isomux/earning/lp-compose.png'});
 }
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
