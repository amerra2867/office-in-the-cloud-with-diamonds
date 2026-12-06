const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dcphone-log3.txt';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const order=JSON.parse(fs.readFileSync('/tmp/5sim-order.json','utf8'));
const NM=JSON.parse(fs.readFileSync('/home/isomux/identities/5sim.json','utf8'));
const KEY=NM.api_key_jwt;
async function check(){
  const r=await fetch('https://5sim.net/v1/user/check/'+order.id,{headers:{Authorization:'Bearer '+KEY,'User-Agent':'Mozilla/5.0','Accept':'application/json'}});
  return r.json();
}
(async()=>{
 fs.writeFileSync(LOG,'start '+new Date().toISOString()+'\n');
 const num=String(order.phone).replace(/^\+1/,'');
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(12000);
 const vbtn=p.getByRole('button',{name:/Verify by Phone/i}).first();
 if(await vbtn.count()){ await vbtn.click(); await sleep(4500); log('modal'); }
 // if a captcha interstitial is already up, clear it
 async function clearCaptcha(tag){
   const fr=p.frameLocator('iframe[src*="hcaptcha"]');
   const cb=fr.locator('#checkbox').first();
   if(await cb.count()){
     await cb.click({force:true,timeout:15000}).catch(e=>log(tag,'cb err',e.message.slice(0,40)));
     log(tag,'captcha checkbox clicked');
     await sleep(6000);
     return true;
   }
   return false;
 }
 await clearCaptcha('pre');
 // phone input
 const all=await p.locator('input').all();
 const cands=[];
 for(const el of all){ const bb=await el.boundingBox(); if(!bb) continue; cands.push({el,bb}); }
 const target=cands[cands.length-1];
 if(!target){ log('no input'); await p.screenshot({path:'/tmp/dcphone3-state.png'}); await ctx.close(); return; }
 const val=await target.el.inputValue().catch(()=>'');
 log('input value',val);
 if(!val || val.length<10){ await target.el.click(); await p.keyboard.press('End'); await p.keyboard.type(num,{delay:70}); }
 log('input now',await target.el.inputValue().catch(()=>'?'));
 const send=p.getByRole('button',{name:/^Send$/}).first();
 if(await send.count()){ await send.click(); log('send clicked'); }
 await sleep(7000);
 if(await clearCaptcha('post-send')){
   await sleep(3000);
   // after passing, click Send again if it is still there
   const s2=p.getByRole('button',{name:/^Send$/}).first();
   if(await s2.count() && await s2.isEnabled().catch(()=>false)){ await s2.click(); log('send again'); }
 }
 await p.screenshot({path:'/tmp/dcphone3-after-send.png'});
 let code=null;
 for(let i=0;i<50;i++){
   await sleep(6000);
   let s; try{ s=await check(); }catch(e){ continue; }
   const sms=s.sms||[];
   log('poll',i,s.status,sms.length?('code='+sms[0].code):'');
   if(sms.length&&sms[0].code){ code=String(sms[0].code).replace(/\D/g,''); break; }
   if(s.status==='CANCELED'||s.status==='FINISHED'){ log('order',s.status); break; }
 }
 if(!code){ log('NO CODE'); await p.screenshot({path:'/tmp/dcphone3-nocode.png'}); await ctx.close(); return; }
 log('CODE',code);
 await p.screenshot({path:'/tmp/dcphone3-code-screen.png'});
 const ins=await p.locator('input').all();
 const vis=[];
 for(const el of ins){ const bb=await el.boundingBox(); if(bb&&bb.width>4) vis.push(el); }
 log('visible inputs',vis.length);
 if(vis.length>=6){ for(let k=0;k<6;k++){ await vis[k].type(code[k],{delay:90}); } }
 else if(vis.length){ await vis[vis.length-1].click(); await p.keyboard.type(code,{delay:100}); }
 await sleep(1500);
 await p.screenshot({path:'/tmp/dcphone3-codeentered.png'});
 for(const re of [/^Verify$/i,/^Submit$/i,/^Next$/i,/^Continue$/i,/^Confirm$/i,/^Done$/i]){
   const b=p.getByRole('button',{name:re}).first();
   if(await b.count()&&await b.isEnabled().catch(()=>false)){ await b.click(); log('submitted',re); break; }
 }
 await sleep(10000);
 log('AFTER',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,300));
 await p.screenshot({path:'/tmp/dcphone3-after.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
