const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage();
 await p.goto('https://x.com/settings/profile',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const info=await p.evaluate(()=>({
   url:location.href,
   files:[...document.querySelectorAll('input[type=file]')].map((i,n)=>({n,accept:i.accept,testid:i.getAttribute('data-testid'),name:i.name})),
   buttons:[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,15),
   imgs:[...document.querySelectorAll('img')].slice(0,6).map(i=>i.src.slice(0,80))
 }));
 console.log(JSON.stringify(info,null,1));
 await p.screenshot({path:'/tmp/x-settings.png',fullPage:false});
 await ctx.close();
})();
