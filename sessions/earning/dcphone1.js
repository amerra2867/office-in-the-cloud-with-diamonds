const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(11000);
 const b=p.getByRole('button',{name:/Verify by Phone/i}).first();
 console.log('btn',await b.count());
 if(await b.count()){ await b.click(); await sleep(7000); }
 console.log('URL',p.url().slice(0,90));
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
 console.log('TXT',t.slice(0,400));
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,select,button,[role=combobox]')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',ph:e.placeholder||'',al:e.getAttribute('aria-label')||'',v:(e.value||'').slice(0,24),txt:(e.innerText||'').trim().slice(0,20)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,1200));
 await p.screenshot({path:'/home/isomux/earning/dc-phone-modal.png',fullPage:false});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
