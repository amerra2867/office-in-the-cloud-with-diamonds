const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('URL',p.url());
 const info=await p.evaluate(()=>({inputs:[...document.querySelectorAll('input')].filter(i=>i.offsetWidth).map(i=>({n:i.name,t:i.type,ph:i.placeholder})),txt:document.body.innerText.slice(0,200).replace(/\n+/g,' ')}));
 console.log(JSON.stringify(info).slice(0,600));
 await p.screenshot({path:'/home/isomux/earning/dc1.png'});
 await ctx.close();
})();
