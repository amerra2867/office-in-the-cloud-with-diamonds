const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const c=JSON.parse(fs.readFileSync('/home/isomux/identities/openrouter.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.or-profile',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://openrouter.ai/sign-up',{waitUntil:'domcontentloaded'}); await sleep(14000);
 console.log('URL',p.url());
 const info=await p.evaluate(()=>({inputs:[...document.querySelectorAll('input')].filter(i=>i.offsetWidth).map(i=>i.type),btns:[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,8),txt:document.body.innerText.slice(0,160).replace(/\n+/g,' ')}));
 console.log(JSON.stringify(info));
 await p.screenshot({path:'/home/isomux/earning/or4.png'});
 await ctx.close();
})();
