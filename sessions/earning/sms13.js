const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(fs.readFileSync('/home/isomux/identities/grizzlysms.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://grizzlysms.com/registration',{waitUntil:'domcontentloaded'}); await sleep(7000);
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,select')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',id:e.id||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,16)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,1000));
 await p.screenshot({path:'/tmp/grizzly-signup.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
