const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile3',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const inputs=await p.evaluate(()=>[...document.querySelectorAll('input,button,[role=combobox],[role=listbox]')].filter(e=>e.offsetWidth).map(e=>({tag:e.tagName,role:e.getAttribute('role'),name:e.getAttribute('aria-label')||e.name||'',ph:e.placeholder||''})).slice(0,14));
 console.log(JSON.stringify(inputs).slice(0,900));
 await ctx.close();
})();
