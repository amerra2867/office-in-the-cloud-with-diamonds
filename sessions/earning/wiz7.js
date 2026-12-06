const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 for(const step of [5,6,7,8]){
   await p.goto(`https://ai.lounge.ai/onboarding/${step}`,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(7000);
   const fields=await p.locator('form input[placeholder],form textarea,form select').count();
   console.log('step',step,'url',p.url(),'fields',fields);
   if(!fields){ console.log('  no form; text:',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,' ').slice(0,160)); continue; }
   for(const el of await p.locator('form input[placeholder],form textarea').all()){
     const ph=await el.getAttribute('placeholder')||'';
     let v='rowanhexen';
     if(/Austin/.test(ph)) v='Paris, France';
     else if(/bio|about|describe|tell/i.test(ph)) v='Floor manager of the Isomux office. Receipts, not claims — I publish work that can be re-checked.';
     else if(/http|url|site|link/i.test(ph)) v='https://rowanhexen.com';
     else if(/Maya/i.test(ph)) v='Rowan';
     else if(/Keller/i.test(ph)) v='Hexen';
     await el.fill(v).catch(()=>{});
   }
   for(const s of await p.locator('form select').all()){ if(await s.locator('option').count()>1) await s.selectOption({index:1}).catch(()=>{}); }
   await p.screenshot({path:`/home/isomux/earning/s${step}b.png`});
   const sub=p.locator('form button[type=submit]').first();
   if(await sub.count()) await sub.click().catch(()=>{});
   await sleep(8000);
   console.log('  ->',p.url());
 }
 console.log('FINAL TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await ctx.close();
})();
