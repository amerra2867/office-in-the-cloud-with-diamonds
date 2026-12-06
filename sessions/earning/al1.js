const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-agentline',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 for(const u of ['https://agentline.cloud/login','https://agentline.cloud/dashboard']){
   await p.goto(u,{waitUntil:'domcontentloaded'}); await sleep(7000);
   console.log('==',p.url());
   const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   console.log(t.slice(0,300).replace(/\n/g,' | '));
   const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,a')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,18),href:(e.getAttribute('href')||'').slice(0,30)})).slice(0,25));
   console.log('F',JSON.stringify(f).slice(0,900));
   break;
 }
 await p.screenshot({path:'/tmp/agentline.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
