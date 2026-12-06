const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://grizzlysms.com/',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const s=p.locator('input[placeholder*="Search"]').first();
 if(await s.count()){ await s.fill('discord'); await sleep(4000); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('DISCORD?',/discord/i.test(t));
 console.log('LINES',JSON.stringify(t.split('\n').filter(x=>/discord/i.test(x)).slice(0,8)));
 await p.screenshot({path:'/tmp/grizzly-search.png'});
 await p.goto('https://grizzlysms.com/profile/top-up',{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(6000);
 const t2=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TOPUP',t2.slice(0,500).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-topup.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
