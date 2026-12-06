const fs=require('fs');
const { execFileSync }=require('child_process');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const PX='135.125.153.188:8080:hexen_sky_proton_me-country-us-region-california-sid-50e7a99cc0d8-filter-medium:ea3bredb2v';
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-smspva',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://smspva.com/signup.html',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,[data-sitekey]')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',id:e.id||'',ph:e.placeholder||'',sk:e.getAttribute&&e.getAttribute('data-sitekey'),txt:(e.innerText||'').trim().slice(0,14)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,900));
 await p.screenshot({path:'/tmp/smspva-signup.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
