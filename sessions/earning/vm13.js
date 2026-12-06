const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://dashboard.voidmob.com/numbers',{waitUntil:'domcontentloaded'}); await sleep(9000);
 await p.getByRole('button',{name:/Start SMS Verification/i}).first().click(); await sleep(3500);
 const search=p.locator('input[placeholder="Search..."]').last(); await search.fill('discord'); await sleep(3000);
 await p.locator('text=/^Discord$/i').first().click({force:true}); await sleep(1500);
 await p.getByRole('button',{name:/^Continue$/}).first().click();
 await sleep(9000);
 console.log('URL',p.url());
 const t=await p.evaluate(()=>document.body.innerText);
 console.log('T',t.replace(/\n{2,}/g,'\n').slice(0,700).replace(/\n/g,' | '));
 const m=t.match(/(\+?1?\s?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/);
 if(m){ const digits=m[1].replace(/\D/g,''); fs.writeFileSync('/tmp/voidmob-number.txt',digits+'\n'); console.log('NUMBER',digits); }
 await p.screenshot({path:'/tmp/voidmob-bought.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
