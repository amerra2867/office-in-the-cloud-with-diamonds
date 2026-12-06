const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const log=(...a)=>console.log(...a);
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://dashboard.voidmob.com/numbers',{waitUntil:'domcontentloaded'}); await sleep(9000);
 const start=p.getByRole('button',{name:/Start SMS Verification/i}).first();
 if(await start.count()){ await start.click(); await sleep(4000); log('opened'); }
 const t1=await p.evaluate(()=>document.body.innerText);
 log('MODAL',t1.replace(/\n{2,}/g,'\n').slice(0,400).replace(/\n/g,' | '));
 const search=p.locator('input[placeholder="Search..."]').last();
 if(await search.count()){ await search.fill('discord'); await sleep(4000); log('searched'); }
 const t2=await p.evaluate(()=>document.body.innerText);
 log('RESULTS',t2.split('\n').filter(x=>/discord/i.test(x)).slice(0,6).join(' | ').slice(0,300));
 const row=p.locator('text=/^Discord$/i').first();
 log('row',await row.count());
 if(await row.count()){ await row.click({force:true}); await sleep(6000); }
 const t3=await p.evaluate(()=>document.body.innerText);
 log('SERVICE',t3.replace(/\n{2,}/g,'\n').slice(0,500).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/voidmob-svc.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
