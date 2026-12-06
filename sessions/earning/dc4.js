const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fs=require('fs');
(async()=>{
 const d=JSON.parse(fs.readFileSync('/home/isomux/identities/discord-draft.json','utf8'));
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile2',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(8000);
 await p.locator('input[name=email]').fill(d.email);
 await p.locator('input[name=global_name]').fill(d.display);
 await p.locator('input[name=username]').fill(d.username).catch(()=>{});
 await p.locator('input[name=password]').fill(d.password);
 const sels=await p.evaluate(()=>[...document.querySelectorAll('select')].map(s=>({label:s.getAttribute('aria-label')||s.name||'',opts:[...s.options].slice(0,3).map(o=>o.text)})));
 console.log('SELECTS',JSON.stringify(sels));
 const pick=async(label,value)=>{ const s=p.locator(`select[aria-label="${label}"], select[name="${label}"]`).first(); if(await s.count()){ await s.selectOption({label:value}).catch(async()=>{await s.selectOption(value).catch(()=>{});}); return true;} return false; };
 const m=await pick('Month','March'); const dy=await pick('Day','15'); const yr=await pick('Year','1994');
 console.log('dob',m,dy,yr);
 const boxes=p.locator('input[type=checkbox]');
 for(let i=0;i<await boxes.count();i++){ await boxes.nth(i).check({force:true}).catch(()=>{}); }
 await p.screenshot({path:'/home/isomux/earning/dc4a.png'});
 await p.getByRole('button',{name:/create account/i}).first().click().catch(e=>console.log('click',e.message.slice(0,40)));
 await sleep(10000);
 console.log('URL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,260));
 await p.screenshot({path:'/home/isomux/earning/dc4b.png'});
 await ctx.close();
})();
