const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 for (const u of ['https://openrouter.ai/sign-in','https://openrouter.ai/sign-up']) {
   await p.goto(u,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(7000);
   const t=(await p.evaluate(()=>document.body.innerText)).slice(0,200);
   console.log(u,'->',p.url(),'|',t.replace(/\n+/g,' ').slice(0,90));
   const gh=p.getByRole('button',{name:/github/i}).first().or(p.getByRole('link',{name:/github/i}).first());
   if(await gh.count()){ await gh.click().catch(()=>{}); await sleep(8000);
     console.log('after gh:',p.url());
     const auth=p.getByRole('button',{name:/authorize|allow/i}).first();
     if(await auth.isVisible().catch(()=>false)){ await auth.click(); await sleep(9000); console.log('authorized ->',p.url()); break; }
   }
 }
 console.log('FINAL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/or-2.png'});
 await ctx.close();
})();
