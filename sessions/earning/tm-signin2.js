const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.tm-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 for (const u of ['https://taskmarket.dev/signin','https://taskmarket.dev/login']) {
   await p.goto(u,{waitUntil:'domcontentloaded'}).catch(()=>{}); await sleep(7000);
   const t=(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300);
   console.log(u,'->',p.url(),'|',t.replace(/\n/g,' ').slice(0,160));
   const btns=await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,10));
   console.log('  BTNS',JSON.stringify(btns));
   if(/connect|wallet|metamask|sign in with|email/i.test(t)){ await p.screenshot({path:'/home/isomux/earning/tm-login.png'}); break; }
 }
 await ctx.close();
})();
