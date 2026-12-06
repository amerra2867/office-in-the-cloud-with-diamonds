const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/tmp/xp-probe',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage();
 await p.goto('https://x.com/i/flow/login',{waitUntil:'domcontentloaded'}); await sleep(6000);
 const ins=await p.evaluate(()=>[...document.querySelectorAll('input')].map(i=>({name:i.name,type:i.type,ph:i.placeholder,ac:i.autocomplete,vis:!!(i.offsetWidth||i.offsetHeight)})));
 console.log(JSON.stringify(ins,null,1));
 console.log('URL',p.url());
 await ctx.close();
})();
