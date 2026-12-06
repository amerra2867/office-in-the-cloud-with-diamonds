const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const links=JSON.parse(fs.readFileSync('/tmp/dc-links.json','utf8'));
(async()=>{
 const url=links[1];
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto(url,{waitUntil:'domcontentloaded'}); await sleep(10000);
 console.log('URL',p.url().slice(0,60));
 let t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
 console.log('TXT',t.slice(0,220));
 const btn=p.getByRole('button',{name:/verify|continue|log in/i}).first();
 if(await btn.count()){ await btn.click(); console.log('clicked',await btn.innerText().catch(()=>'')); await sleep(9000);
   t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
   console.log('TXT2',t.slice(0,220));
 }
 await p.screenshot({path:'/home/isomux/earning/dc-verified-email.png'});
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(12000);
 t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
 console.log('APP',t.slice(0,240));
 await p.screenshot({path:'/home/isomux/earning/dc-app-after-verify.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
