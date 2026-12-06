const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://openrouter.ai/settings/keys',{waitUntil:'domcontentloaded'}); await sleep(12000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n');
 console.log('TEXT>>',t.slice(0,400));
 const btns=await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,10));
 console.log('BTNS',JSON.stringify(btns));
 await p.screenshot({path:'/home/isomux/earning/or-keys.png'});
 await ctx.close();
})();
