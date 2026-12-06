const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage();
 await p.goto('https://x.com/settings/profile',{waitUntil:'domcontentloaded'}); await sleep(6000);
 const info=await p.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map((i,n)=>{
   const r=i.getBoundingClientRect();
   let a=i, labels=[];
   for(let k=0;k<5&&a;k++){ a=a.parentElement; if(a) labels.push((a.getAttribute('aria-label')||'')+'|'+(a.getAttribute('data-testid')||'')); }
   return {n,x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),labels};
 }));
 console.log(JSON.stringify(info,null,1));
 console.log('vp',await p.evaluate(()=>[innerWidth,innerHeight]));
 await ctx.close();
})();
