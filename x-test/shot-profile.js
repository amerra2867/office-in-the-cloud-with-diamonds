const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct',{channel:'chrome',headless:false,viewport:{width:1100,height:800},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage();
 await p.goto('https://x.com/hexenc3e916',{waitUntil:'domcontentloaded'}); await sleep(7000);
 await p.screenshot({path:'/home/isomux/avatar-test/profile-live.png'});
 const b=await p.evaluate(()=>{const i=document.querySelector('img[src*="profile_banners"]')||document.querySelector('a[href*="/header_photo"] img');return i?i.src:null;});
 console.log('banner',b);
 await ctx.close();
})();
