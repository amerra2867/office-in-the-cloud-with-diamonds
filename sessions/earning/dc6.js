const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile3',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const info=await p.evaluate(()=>[...document.querySelectorAll('select')].map((s,i)=>({i,a:s.getAttribute('aria-label'),n:s.name,first5:[...s.options].slice(0,5).map(o=>({v:o.value,t:o.text}))})));
 console.log(JSON.stringify(info).slice(0,700));
 await ctx.close();
})();
