const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,
   proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},screen:{width:412,height:915},
   deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(8000);
 console.log('URL',p.url());
 const info=await p.evaluate(()=>({
   ua:navigator.userAgent.slice(0,80), dpr:devicePixelRatio, w:innerWidth, h:innerHeight,
   touch:navigator.maxTouchPoints,
   fields:[...document.querySelectorAll('input,select,[role=combobox],button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',al:e.getAttribute('aria-label')||'',txt:(e.innerText||'').trim().slice(0,18)}))
 }));
 console.log('INFO',JSON.stringify(info).slice(0,1400));
 await p.screenshot({path:'/home/isomux/earning/mob-form.png',fullPage:false});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
