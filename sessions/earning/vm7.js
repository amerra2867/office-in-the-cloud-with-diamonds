const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const t0=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 if(/BALANCE/.test(t0)){
   const tu=p.getByRole('button',{name:/^Top Up$/i}).first().or(p.getByText(/^Top up$/i).first());
   if(await tu.count()){ await tu.click().catch(()=>{}); await sleep(6000); }
 }
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,700).replace(/\n/g,' | '));
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,select')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,22)})));
 console.log('F',JSON.stringify(f).slice(0,700));
 await p.screenshot({path:'/tmp/voidmob-topup.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
