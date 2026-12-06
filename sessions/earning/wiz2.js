const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(9000);
 // use GitHub only
 const gh=p.getByRole('button',{name:/github/i}).first().or(p.getByRole('link',{name:/github/i}).first());
 await gh.click().catch(()=>{}); await sleep(8000);
 if(!/ai\.lounge\.ai/.test(p.url())){ console.log('NOT ON LOUNGE',p.url().slice(0,60)); await ctx.close(); return; }
 console.log('LOUNGE',p.url());
 const step=await p.evaluate(()=>{const f=document.querySelector('form');const els=[...(f?f.querySelectorAll('input,textarea,select'):[])].filter(e=>e.offsetWidth);return els.map(e=>({tag:e.tagName,type:e.type||'',name:e.name||'',ph:e.placeholder||'',al:e.getAttribute('aria-label')||''}))});
 console.log('FIELDS',JSON.stringify(step).slice(0,500));
 await p.screenshot({path:'/home/isomux/earning/wiz2.png'});
 await ctx.close();
})();
