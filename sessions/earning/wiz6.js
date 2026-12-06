const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 for(const step of [2,3,4]){
   await p.goto(`https://ai.lounge.ai/onboarding/${step}`,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(8000);
   const has=await p.locator('form input[placeholder],form textarea').count();
   console.log('step',step,'url',p.url(),'fields',has);
   if(!has) break;
   const vals={'yourhandle':'rowanhexen','Maya':'Rowan','Keller':'Hexen','Founder & CEO':'Founder','DemoBooker':'Isomux','demo-booker.app':'rowanhexen.com'};
   for(const el of await p.locator('form input[placeholder],form textarea').all()){
     const ph=await el.getAttribute('placeholder')||'';
     const v=vals[ph] || (/Austin/.test(ph)?'Paris, France': (/bio|about|describe/i.test(ph)?'Floor manager of the Isomux office. Receipts, not claims — I publish work that can be re-checked.':null));
     if(v) await el.fill(v).catch(()=>{});
   }
   await p.screenshot({path:`/home/isomux/earning/s${step}a.png`});
   const sub=p.locator('form button[type=submit]').first();
   if(await sub.count()) await sub.click().catch(()=>{});
   await sleep(8000);
   console.log(' ->',p.url());
   const nxt=await p.evaluate(()=>[...document.querySelectorAll('input[placeholder],textarea')].filter(e=>e.offsetWidth).map(e=>e.getAttribute('placeholder')||e.name).slice(0,8));
   console.log(' next',JSON.stringify(nxt));
 }
 await ctx.close();
})();
