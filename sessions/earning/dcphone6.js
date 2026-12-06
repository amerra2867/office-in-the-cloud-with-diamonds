const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dcp6-log.txt';
const ANS='/tmp/dcp-answer.json';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const order=JSON.parse(fs.readFileSync('/tmp/5sim-order.json','utf8'));
const NM=JSON.parse(fs.readFileSync('/home/isomux/identities/5sim.json','utf8'));
const KEY=NM.api_key_jwt;
async function check(){
  const r=await fetch('https://5sim.net/v1/user/check/'+order.id,{headers:{Authorization:'Bearer '+KEY,'User-Agent':'Mozilla/5.0','Accept':'application/json'}});
  return r.json();
}
(async()=>{
 fs.writeFileSync(LOG,'start '+new Date().toISOString()+'\n'); try{fs.unlinkSync(ANS);}catch(e){}
 const num=String(order.phone).replace(/^\+1/,'');
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(11000);
 const vbtn=p.getByRole('button',{name:/Verify by Phone/i}).first();
 if(await vbtn.count()){ await vbtn.click(); await sleep(4000); log('modal'); }
 const all=await p.locator('input').all();
 let target=null; for(const el of all){ const bb=await el.boundingBox(); if(bb) target=el; }
 if(!target){ log('no input'); await ctx.close(); return; }
 const val=await target.inputValue().catch(()=>'');
 if(!val||val.length<10){ await target.click(); await p.keyboard.press('End'); await p.keyboard.type(num,{delay:60}); }
 log('num',await target.inputValue().catch(()=>'?'));
 await p.getByRole('button',{name:/^Send$/}).first().click(); log('send');
 await sleep(6000);
 // checkbox frame if present
 const cbs=await p.locator('iframe[src*="frame=checkbox"]').all();
 for(const f of cbs){ const bb=await f.boundingBox(); if(!bb||bb.width<10) continue; await p.mouse.click(bb.x+30,bb.y+bb.height/2); log('checkbox clicked'); await sleep(7000); break; }
 await sleep(3000);
 const fr=p.frames().find(f=>f.url().includes('frame=challenge'));
 if(!fr){ log('NO CHALLENGE'); await p.screenshot({path:'/tmp/dcp-noframe.png'}); }
 else {
   const canvas=fr.locator('canvas').first();
   const box=await canvas.boundingBox();
   log('canvas',JSON.stringify(box));
   const big=p.locator('iframe').last();
   await big.screenshot({path:'/tmp/dcp-frame.png'});
   await sleep(5000);
   await big.screenshot({path:'/tmp/dcp-frame.png'});
   log('READY');
   const t0=Date.now(); let ans=null;
   while(Date.now()-t0<180000){ if(fs.existsSync(ANS)){ try{ans=JSON.parse(fs.readFileSync(ANS,'utf8'));}catch(e){} if(ans&&ans.end)break; } await sleep(1500); }
   if(ans){
     const A={x:box.x+ans.start[0]*box.width,y:box.y+ans.start[1]*box.height};
     const B={x:box.x+ans.end[0]*box.width,y:box.y+ans.end[1]*box.height};
     log('drag',JSON.stringify(A),JSON.stringify(B));
     await p.mouse.move(A.x,A.y); await p.mouse.down(); await sleep(320);
     const N=24; for(let i=1;i<=N;i++){ const t=i/N; await p.mouse.move(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t); await sleep(45); }
     await sleep(200); await p.mouse.up(); await sleep(2500);
     await big.screenshot({path:'/tmp/dcp-dropped.png'});
     const ver=fr.locator("text=/^Verify$/").first();
     if(await ver.count()){ await ver.click(); log('verify'); }
     await sleep(8000);
     try{ log('FRAME',(await fr.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,160)); }catch(e){ log('frame gone'); }
   } else log('NO ANSWER');
 }
 await p.screenshot({path:'/tmp/dcp-after.png'});
 let code=null;
 for(let i=0;i<40;i++){
   let s; try{ s=await check(); }catch(e){ continue; }
   const sms=s.sms||[];
   log('poll',i,s.status,sms.length?('code='+sms[0].code):'');
   if(sms.length&&sms[0].code){ code=String(sms[0].code).replace(/\D/g,''); break; }
   if(s.status==='CANCELED'||s.status==='FINISHED') break;
   await sleep(6000);
 }
 if(!code){ log('NO CODE'); await ctx.close(); return; }
 log('CODE',code);
 await p.screenshot({path:'/tmp/dcp-code-screen.png'});
 const ins=await p.locator('input').all(); const vis=[];
 for(const el of ins){ const bb=await el.boundingBox(); if(bb&&bb.width>4) vis.push(el); }
 log('inputs',vis.length);
 if(vis.length>=6){ for(let k=0;k<6;k++){ await vis[k].type(code[k],{delay:90}); } }
 else if(vis.length){ await vis[vis.length-1].click(); await p.keyboard.type(code,{delay:100}); }
 await sleep(1200);
 await p.screenshot({path:'/tmp/dcp-codeentered.png'});
 for(const re of [/^Verify$/i,/^Submit$/i,/^Next$/i,/^Continue$/i,/^Confirm$/i,/^Done$/i]){
   const b=p.getByRole('button',{name:re}).first();
   if(await b.count()&&await b.isEnabled().catch(()=>false)){ await b.click(); log('submitted',re); break; }
 }
 await sleep(10000);
 log('AFTER',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,300));
 await p.screenshot({path:'/tmp/dcp-final.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
