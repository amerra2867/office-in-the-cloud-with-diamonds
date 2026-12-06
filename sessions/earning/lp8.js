const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/inbox',{waitUntil:'domcontentloaded'}); await sleep(9000);
 await p.screenshot({path:'/home/isomux/earning/lp-inbox2.png',fullPage:false});
 const t=(await p.evaluate(()=>{
   const m=document.querySelector('main')||document.body; return m.innerText;
 })||'').replace(/\n{2,}/g,'\n');
 console.log('MAIN',t.slice(0,700).replace(/\n/g,' | '));
 const links=await p.evaluate(()=>[...document.querySelectorAll('a')].filter(a=>a.offsetWidth).map(a=>({t:(a.innerText||'').trim().slice(0,30),h:a.getAttribute('href')})).filter(o=>/inbox|thread|dm|message/i.test(o.h||'')).slice(0,10));
 console.log('LINKS',JSON.stringify(links));
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
