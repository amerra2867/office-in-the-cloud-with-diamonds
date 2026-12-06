const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 for(const u of ['https://discord.com/channels/@me','https://discord.com/login']){
   await p.goto(u,{waitUntil:'domcontentloaded'}); await sleep(12000);
   const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
   console.log('URL',p.url());
   console.log('TXT',t.slice(0,260));
 }
 await p.screenshot({path:'/home/isomux/earning/mob-loggedin.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
