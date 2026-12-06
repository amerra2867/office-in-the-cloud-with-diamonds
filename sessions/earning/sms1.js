const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-smspva',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 for(const u of ['https://smspva.com/new_theme/dashboard','https://smspva.com/']){
   await p.goto(u,{waitUntil:'domcontentloaded'}); await sleep(7000);
   const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   console.log('==',p.url());
   console.log(t.slice(0,400).replace(/\n/g,' | '));
   if(/balance|баланс|logout|выход/i.test(t)) break;
 }
 console.log('URL',p.url());
 await p.screenshot({path:'/tmp/smspva.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
