const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://grizzlysms.com/login',{waitUntil:'domcontentloaded'}); await sleep(7000);
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,iframe')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',id:e.id||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,16),src:(e.src||'').slice(0,50)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,900));
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,240).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-login.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
