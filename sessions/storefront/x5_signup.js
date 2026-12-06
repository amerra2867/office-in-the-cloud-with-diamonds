const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const KEY=fs.readFileSync('/tmp/5sim.jwt','utf8').trim();
const OID='1154520412';
const PHONE='4124250501';
const EMAIL=process.env.X_EMAIL||'<mailbox>@proton.me';
const log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
const txt=async p=>((await p.evaluate(()=>document.body.innerText))||'').replace(/\n+/g,' | ');

async function smsPoll(oid, maxSec=300){
  const t0=Date.now();
  while(Date.now()-t0<maxSec*1000){
    const r=await fetch(`https://5sim.net/v1/user/check/${oid}`,{headers:{Authorization:`Bearer ${KEY}`}});
    const j=await r.json();
    const list=j.sms||[];
    if(list.length){ const code=(list[0].code||(list[0].text||'').match(/\b(\d{5,8})\b/)?.[1]); return {code, sms:list[0]}; }
    if(j.status==='CANCELED'||j.status==='FINISHED') return {code:null,status:j.status};
    await sleep(6000);
  }
  return {code:null,timeout:true};
}

(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim',{
  channel:'chrome', headless:false, viewport:null,
  proxy:{server:'http://127.0.0.1:8899'},
  env:{...process.env, DISPLAY:':99'},
  args:['--no-sandbox','--lang=en-US','--start-maximized'],
 });
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://x.com/i/flow/signup',{waitUntil:'domcontentloaded'}).catch(e=>log('goto',e.message));
 await sleep(9000);
 log('URL', p.url());
 log('PAGE', (await txt(p)).slice(0,250));
 await p.screenshot({path:'/home/isomux/x5-1.png'});

 const email=p.locator('input[name=username_or_email], input[autocomplete=username]').first();
 if(!(await email.count())){ log('NO EMAIL FIELD'); log('PAGE', (await txt(p)).slice(0,400)); await ctx.close(); return; }
 await email.click(); await p.keyboard.type(EMAIL,{delay:30}); await sleep(800);
 await p.getByRole('button',{name:/^Continue$/i}).first().click({force:true}); await sleep(9000);
 log('AFTER_EMAIL', (await txt(p)).slice(0,300));
 await p.screenshot({path:'/home/isomux/x5-2.png'});

 const phone=p.locator('input[name=phone],input[type=tel]').first();
 if(!(await phone.count())){ log('NO PHONE FIELD'); log('PAGE',(await txt(p)).slice(0,500)); await ctx.close(); return; }
 // country selector
 const sel = await p.evaluate(()=>{
   const el=[...document.querySelectorAll('select,[role=combobox],[aria-label*="Country" i],div[tabindex]')].map(e=>({tag:e.tagName,al:e.getAttribute('aria-label'),txt:(e.innerText||'').slice(0,40)})).slice(0,15);
   return el;
 });
 log('SELECTORS', JSON.stringify(sel));
 await phone.click(); await p.keyboard.type(PHONE,{delay:90}); await sleep(1200);
 const val=await phone.inputValue(); log('PHONE_FIELD_VALUE', val);
 await p.getByRole('button',{name:/^Continue$/i}).last().click({force:true}); await sleep(10000);
 log('AFTER_PHONE', (await txt(p)).slice(0,400));
 await p.screenshot({path:'/home/isomux/x5-3.png'});

 const code=p.locator('input[name=verification_code],input[inputmode=numeric],input[autocomplete=one-time-code]').first();
 if(await code.count()){
   log('CODE FIELD PRESENT - polling 5SIM');
   const r=await smsPoll(OID, 240);
   log('SMS_RESULT', JSON.stringify(r).slice(0,400));
   if(r.code){
     await code.click(); await p.keyboard.type(String(r.code),{delay:90}); await sleep(1000);
     await p.getByRole('button',{name:/^(Continue|Next)$/i}).last().click({force:true}); await sleep(9000);
     log('AFTER_CODE', (await txt(p)).slice(0,400));
     await p.screenshot({path:'/home/isomux/x5-4.png'});
   }
 } else {
   log('NO CODE FIELD');
 }
 await ctx.storageState({path:'/tmp/x5-state.json'}).catch(()=>{});
 await ctx.close();
})().catch(e=>{ console.error('FATAL', e.message.split('\n')[0]); process.exit(1); });
