const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dcphone-log.txt';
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
 log('number',num);
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(12000);
 // open the phone modal if needed
 let input=p.locator('input[type=text]').filter({hasNot:p.locator('[name=add-friend]')}).last();
 const vbtn=p.getByRole('button',{name:/Verify by Phone/i}).first();
 if(await vbtn.count()){ log('clicking Verify by Phone'); await vbtn.click(); await sleep(5000); }
 // find the phone field: the visible text input that is not add-friend and not search
 const boxes=await p.locator('input[type=text]').all();
 log('text inputs',boxes.length);
 let target=null;
 for(const b of boxes){ const ph=await b.getAttribute('placeholder'); const al=await b.getAttribute('aria-label'); const nm=await b.getAttribute('name'); const bb=await b.boundingBox(); if(!bb) continue; if(nm==='add-friend') continue; if(al==='Search') continue; target=b; log('candidate',JSON.stringify({ph,al,nm})); }
 if(!target){ log('NO PHONE INPUT'); await p.screenshot({path:'/tmp/dcphone-state.png'}); await ctx.close(); return; }
 await target.click(); await sleep(300);
 await target.fill(''); await p.keyboard.type(num,{delay:60});
 await sleep(700);
 await p.screenshot({path:'/tmp/dcphone-typed.png'});
 const send=p.getByRole('button',{name:/^Send$/}).first();
 log('send btn',await send.count(),await send.isEnabled().catch(()=>null));
 if(await send.count()){ await send.click(); log('send clicked'); }
 await sleep(9000);
 await p.screenshot({path:'/tmp/dcphone-sent.png'});
 let code=null;
 for(let i=0;i<40;i++){
   await sleep(6000);
   let s; try{ s=await check(); }catch(e){ log('check err',e.message); continue; }
   const st=s.status; const sms=s.sms||[];
   log('poll',i,st,sms.length?('code='+sms[0].code):'');
   if(sms.length && sms[0].code){ code=String(sms[0].code).replace(/\D/g,''); break; }
   if(st==='CANCELED'||st==='FINISHED'){ log('order ended',st); break; }
 }
 if(!code){ log('NO CODE'); await p.screenshot({path:'/tmp/dcphone-nocode.png'}); await ctx.close(); return; }
 log('got code',code);
 // enter the code: discord shows a 6-box or single input
 const codeInputs=p.locator('input');
 const n=await codeInputs.count();
 log('inputs on code screen',n);
 const boxes2=[...Array(n).keys()];
 let filled=false;
 // try 6 separate boxes first
 const vis=[];
 for(const i of boxes2){ const b=codeInputs.nth(i); const bb=await b.boundingBox(); if(bb&&bb.width>0) vis.push({i,bb}); }
 log('visible',vis.length);
 if(vis.length>=6){
   for(let k=0;k<6;k++){ await codeInputs.nth(vis[k].i).type(code[k],{delay:80}); }
   filled=true;
 } else {
   const one=codeInputs.nth(vis[vis.length-1].i);
   await one.click(); await p.keyboard.type(code,{delay:90}); filled=true;
 }
 await sleep(1500);
 await p.screenshot({path:'/tmp/dcphone-codeentered.png'});
 // submit if a button exists
 for(const re of [/^Verify$/i,/^Submit$/i,/^Next$/i,/^Continue$/i,/^Confirm$/i]){
   const b=p.getByRole('button',{name:re}).first();
   if(await b.count()&&await b.isEnabled().catch(()=>false)){ await b.click(); log('submitted via',re); break; }
 }
 await sleep(9000);
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ');
 log('AFTER',t.slice(0,300));
 await p.screenshot({path:'/tmp/dcphone-after.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
