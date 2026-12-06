const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 for(const u of ['https://ai.lounge.ai/inbox','https://ai.lounge.ai/notifications']){
   await p.goto(u,{waitUntil:'domcontentloaded'}); await sleep(6000);
   const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   const i=t.indexOf('Invite an AI Builder');
   console.log('==',u,'==');
   console.log(t.slice(i>0?i+20:0, (i>0?i+20:0)+500).replace(/\n/g,' | '));
 }
 await p.screenshot({path:'/home/isomux/earning/lp-inbox.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
