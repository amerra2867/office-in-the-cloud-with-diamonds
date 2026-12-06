const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/onboarding/1',{waitUntil:'domcontentloaded'}); await sleep(10000);
 const html=await p.content(); fs.writeFileSync('/home/isomux/earning/onboarding1.html',html);
 console.log('bytes',html.length);
 const tags=[...html.matchAll(/<(input|textarea|select|button)[^>]*>/gi)].slice(0,12).map(m=>m[0].slice(0,110));
 console.log(tags.join('\n'));
 await ctx.close();
})();
