const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const fs=require('fs');
(async()=>{
 const d=JSON.parse(fs.readFileSync('/home/isomux/identities/discord-draft.json','utf8'));
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile3',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(8000);
 await p.locator('input[name=email]').fill(d.email);
 await p.locator('input[name=global_name]').fill(d.display);
 await p.locator('input[name=username]').fill(d.username).catch(()=>{});
 await p.locator('input[name=password]').fill(d.password);
 const sels=await p.evaluate(()=>[...document.querySelectorAll('select')].map(s=>({a:s.getAttribute('aria-label')||'',n:s.name,opts:s.options.length})));
 console.log('SELS',JSON.stringify(sels));
 const setSel=async(sel,label)=>{ const s=p.locator(sel).first(); if(await s.count()){ await s.selectOption({label}).catch(async()=>{ await s.selectOption({index:1}).catch(()=>{}); }); } };
 await setSel('select[aria-label="Month"], select[name="month"]','March');
 await setSel('select[aria-label="Day"], select[name="day"]','15');
 await setSel('select[aria-label="Year"], select[name="year"]','1994');
 const cbs=p.locator('input[type=checkbox]');
 console.log('checkboxes',await cbs.count());
 for(let i=0;i<await cbs.count();i++){ await cbs.nth(i).check({force:true}).catch(()=>{}); }
 await p.screenshot({path:'/home/isomux/earning/dc5a.png'});
 await p.getByRole('button',{name:/create account/i}).first().click().catch(e=>console.log('click',e.message.slice(0,40)));
 await sleep(10000);
 console.log('URL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/dc5b.png'});
 await ctx.close();
})();
