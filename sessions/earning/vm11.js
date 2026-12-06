const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/wallet',{waitUntil:'domcontentloaded'}); await sleep(8000);
 let t=await p.evaluate(()=>document.body.innerText);
 const m=t.match(/BALANCE\s*\n?\s*\$([0-9.]+)/i);
 console.log('BAL',m?m[1]:'?');
 await p.goto('https://dashboard.voidmob.com/numbers?service=discord&q=Discord',{waitUntil:'domcontentloaded'}); await sleep(9000);
 t=await p.evaluate(()=>document.body.innerText);
 console.log('PAGE',t.replace(/\n{2,}/g,'\n').slice(0,600).replace(/\n/g,' | '));
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,26)})));
 console.log('F',JSON.stringify(f).slice(0,900));
 await p.screenshot({path:'/tmp/voidmob-numbers.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
