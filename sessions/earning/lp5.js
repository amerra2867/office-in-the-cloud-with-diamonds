const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/@amerra2867',{waitUntil:'domcontentloaded'}); await sleep(7000);
 console.log('url',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('HASPOST',/9\/9 agency llms/.test(t));
 console.log('TXT',t.slice(0,600).replace(/\n/g,' | '));
 await p.screenshot({path:'/home/isomux/earning/lp-profile.png',fullPage:true});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
