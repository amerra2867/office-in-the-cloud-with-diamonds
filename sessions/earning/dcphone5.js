const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dcphone-log4.txt';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const order=JSON.parse(fs.readFileSync('/tmp/5sim-order.json','utf8'));
const NM=JSON.parse(fs.readFileSync('/home/isomux/identities/5sim.json','utf8'));
const KEY=NM.api_key_jwt;
async function check(){
  const r=await fetch('https://5sim.net/v1/user/check/'+order.id,{headers:{Authorization:'Bearer '+KEY,'User-Agent':'Mozilla/5.0','Accept':'application/json'}});
  return r.json();
}
async function passCheckbox(p,tag){
  // find the checkbox iframe and click the box by its own coordinates
  const frames=await p.locator('iframe[src*="frame=checkbox"]').all();
  log(tag,'checkbox frames',frames.length);
  for(const f of frames){
    const bb=await f.boundingBox();
    if(!bb||bb.width<10) continue;
    // hCaptcha checkbox sits ~30px from the left, vertically centred in a 60-ish px strip
    const x=bb.x+30, y=bb.y+bb.height/2;
    await p.mouse.click(x,y);
    log(tag,'clicked at',Math.round(x),Math.round(y));
    await sleep(7000);
    return true;
  }
  return false;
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
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(11000);
 await passCheckbox(p,'pre');
 const vbtn=p.getByRole('button',{name:/Verify by Phone/i}).first();
 if(await vbtn.count()){ await vbtn.click(); await sleep(4000); log('modal'); }
 const all=await p.locator('input').all();
 let target=null;
 for(const el of all){ const bb=await el.boundingBox(); if(bb) target=el; }
 if(!target){ log('no input'); await ctx.close(); return; }
 const val=await target.inputValue().catch(()=>'');
 if(!val||val.length<10){ await target.click(); await p.keyboard.press('End'); await p.keyboard.type(num,{delay:60}); }
 log('num',await target.inputValue().catch(()=>'?'));
 const send=p.getByRole('button',{name:/^Send$/}).first();
 await send.click(); log('send');
 await sleep(6000);
 await passCheckbox(p,'post');
 await sleep(4000);
 await p.screenshot({path:'/tmp/dcphone4-aftercaptcha.png'});
 const s2=p.getByRole('button',{name:/^Send$/}).first();
 if(await s2.count()&&await s2.isEnabled().catch(()=>false)){ await s2.click(); log('send2'); await sleep(6000); }
 let code=null;
 for(let i=0;i<45;i++){
   await sleep(6000);
   let s; try{ s=await check(); }catch(e){ continue; }
   const sms=s.sms||[];
   log('poll',i,s.status,sms.length?('code='+sms[0].code):'');
   if(sms.length&&sms[0].code){ code=String(sms[0].code).replace(/\D/g,''); break; }
   if(s.status==='CANCELED'||s.status==='FINISHED'){ log('order',s.status); break; }
 }
 if(!code){ log('NO CODE'); await p.screenshot({path:'/tmp/dcphone4-nocode.png'}); await ctx.close(); return; }
 log('CODE',code);
 await p.screenshot({path:'/tmp/dcphone4-codescreen.png'});
 const ins=await p.locator('input').all();
 const vis=[];
 for(const el of ins){ const bb=await el.boundingBox(); if(bb&&bb.width>4) vis.push(el); }
 log('visible',vis.length);
 if(vis.length>=6){ for(let k=0;k<6;k++){ await vis[k].type(code[k],{delay:90}); } }
 else if(vis.length){ await vis[vis.length-1].click(); await p.keyboard.type(code,{delay:100}); }
 await sleep(1200);
 await p.screenshot({path:'/tmp/dcphone4-codeentered.png'});
 for(const re of [/^Verify$/i,/^Submit$/i,/^Next$/i,/^Continue$/i,/^Confirm$/i,/^Done$/i]){
   const b=p.getByRole('button',{name:re}).first();
   if(await b.count()&&await b.isEnabled().catch(()=>false)){ await b.click(); log('submitted',re); break; }
 }
 await sleep(10000);
 log('AFTER',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,300));
 await p.screenshot({path:'/tmp/dcphone4-after.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
