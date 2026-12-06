const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/auth/verify?token=0969d55d620adfc76299e27f033ec03d9031a0723b1616e4d8980323fe5eabaf',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('URL',p.url());
 let t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('DASH',t.slice(0,400).replace(/\n/g,' | '));
 // look for billing / balance
 for(const u of ['https://dashboard.voidmob.com/billing','https://dashboard.voidmob.com/wallet','https://dashboard.voidmob.com/settings/billing']){
   await p.goto(u,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(5000);
   const tt=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   console.log('==',p.url(),'|',tt.slice(0,260).replace(/\n/g,' | '));
   if(/balance|top up|deposit|billing/i.test(tt)) break;
 }
 await p.screenshot({path:'/tmp/voidmob-dash.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
