const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,120));});
 p.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=400)errs.push(r.status()+' '+r.url().slice(0,70));});
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(12000);
 const st=await p.evaluate(()=>({title:document.title,len:document.body.innerText.length,
   txt:document.body.innerText.slice(0,200),root:document.getElementById('app-mount')?document.getElementById('app-mount').childElementCount:-1,
   html:document.documentElement.outerHTML.length}));
 console.log('STATE',JSON.stringify(st));
 console.log('ERRS',JSON.stringify(errs.slice(0,6)));
 await p.screenshot({path:'/home/isomux/earning/mob-diag.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
