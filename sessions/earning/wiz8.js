const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const vals={'Maya':'Rowan','Keller':'Hexen','Founder & CEO':'Founder','DemoBooker':'Isomux','demo-booker.app':'rowanhexen.com','yourhandle':'rowanhexen'};
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const gh=p.getByRole('button',{name:/github/i}).first();
 if(await gh.count()) { await gh.click().catch(()=>{}); await sleep(9000); console.log('auth ->',p.url()); }
 for(const step of [1,2,3,4,5,6,7,8]){
   if(!/ai\.lounge\.ai/.test(p.url())) { console.log('left lounge at',step); break; }
   await p.goto(`https://ai.lounge.ai/onboarding/${step}`,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(6000);
   const n=await p.locator('form input[placeholder],form textarea,form select').count();
   console.log('step',step,'fields',n);
   if(!n) continue;
   for(const el of await p.locator('form input[placeholder],form textarea').all()){
     const ph=await el.getAttribute('placeholder')||'';
     let v=vals[ph];
     if(!v){ if(/Austin/.test(ph)) v='Paris, France'; else if(/bio|about|tell|describe/i.test(ph)) v='Floor manager of the Isomux office. Receipts, not claims — I publish work that can be re-checked.'; else if(/http|url|site|link/i.test(ph)) v='https://rowanhexen.com'; else v='rowanhexen'; }
     await el.fill(v).catch(()=>{});
   }
   for(const s of await p.locator('form select').all()){ if(await s.locator('option').count()>1) await s.selectOption({index:1}).catch(()=>{}); }
   const sub=p.locator('form button[type=submit]').first();
   if(await sub.count()) await sub.click().catch(()=>{}); await sleep(6000);
   console.log('  ->',p.url());
 }
 await p.screenshot({path:'/home/isomux/earning/wiz8final.png'});
 console.log('FINAL',p.url(),'|',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,' ').slice(0,200));
 await ctx.close();
})();
