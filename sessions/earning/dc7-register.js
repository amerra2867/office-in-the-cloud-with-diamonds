const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dc7-log.txt'; const ANS='/tmp/dc7-answer.json';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const EMAIL='dc5@rowanhexen.com';
const USER='rowanhexen5';
const PASS='Dc7-mipn3txw!5r';
const DISPLAY='Rowan Hexen';
(async()=>{
 fs.writeFileSync(LOG,'start '+new Date().toISOString()+'\n'); try{fs.unlinkSync(ANS);}catch(e){}
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dc7',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8898'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(14000);
 if(!(await p.locator('input[name=email]').count())){ await p.screenshot({path:'/tmp/dc7-noemail.png'}); log('NOEMAIL url='+p.url()+' txt='+(await p.evaluate(()=>document.body.innerText||'')).replace(/\n+/g,' | ').slice(0,200)); await ctx.close(); return; }
 log('loaded url='+p.url());
 await p.locator('input[name=email]').fill(EMAIL);
 await p.locator('input[name=global_name]').fill(DISPLAY);
 await p.locator('input[name=username]').fill(USER);
 await p.locator('input[name=password]').fill(PASS);
 log('fields');
 const combos=p.locator('[role=combobox]');
 log('combos',await combos.count());
 for(const [label,needle] of [['Month','March'],['Day','12'],['Year','1992']]){
   const cb=p.locator(`[role=combobox][aria-label="${label}"]`);
   const box=await cb.boundingBox().catch(()=>null);
   if(!box){ log('no box',label); continue; }
   await p.touchscreen.tap(box.x+box.width/2, box.y+box.height/2); await sleep(700);
   for(let i=0;i<40;i++){ const t=(await cb.innerText()).trim(); if(t.toLowerCase().startsWith(needle.toLowerCase())) break; await p.keyboard.press('ArrowDown'); await sleep(420); }
   await p.keyboard.press('Enter'); await sleep(400);
   log('dob',label,(await cb.innerText()).trim());
 }
 await p.evaluate(()=>{const c=[...document.querySelectorAll('input[type=checkbox]')];c.forEach(x=>{if(!x.checked)x.click()});const b=document.querySelector('button[type=submit]');if(b)b.scrollIntoView({block:'center'});});
 await sleep(900);
 const st=await p.evaluate(()=>{const b=document.querySelector('button[type=submit]');const r=b.getBoundingClientRect();return {dis:b.disabled,x:r.x,y:r.y,w:r.width,h:r.height,ih:innerHeight};});
 log('submit',JSON.stringify(st));
 if(st.dis){ log('DISABLED'); await p.screenshot({path:'/tmp/dc7-disabled.png'}); await ctx.close(); return; }
 await p.touchscreen.tap(st.x+st.w/2, Math.min(st.y+st.h/2, st.ih-12));
 await sleep(12000);
 const fr=p.frames().find(f=>f.url().includes('frame=challenge'));
 if(fr){
   const canvas=fr.locator('canvas').first(); const box=await canvas.boundingBox();
   const big=p.locator('iframe').last();
   const ibox=await big.boundingBox().catch(()=>null);
   await big.screenshot({path:'/tmp/dc7-frame.png'}); await sleep(5000); await big.screenshot({path:'/tmp/dc7-frame.png'});
   try{const _t=await fr.locator('body').innerText(); log('INSTR', _t.replace(/\n+/g,' | ').slice(0,140));}catch(e){}
   log('canvas',JSON.stringify(box),'iframe',JSON.stringify(ibox),'READY');
   const t0=Date.now(); let ans=null;
   while(Date.now()-t0<600000){ if(fs.existsSync(ANS)){ try{ans=JSON.parse(fs.readFileSync(ANS,'utf8'));}catch(e){} if(ans&&ans.end)break; } await sleep(1500); }
   if(ans){
     const A={x:box.x+ans.start[0]*box.width,y:box.y+ans.start[1]*box.height};
     const B={x:box.x+ans.end[0]*box.width,y:box.y+ans.end[1]*box.height};
     log('drag',JSON.stringify(A),JSON.stringify(B));
     await p.mouse.move(A.x,A.y); await p.mouse.down(); await sleep(320);
     const N=24; for(let i=1;i<=N;i++){ const t=i/N; await p.mouse.move(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t); await sleep(45);} 
     await sleep(200); await p.mouse.up(); await sleep(2500);
     await p.screenshot({path:'/tmp/dc7-dropped.png'});
     const vcount=await fr.locator('text=/^Verify$/').count();
     log('verify_count',vcount);
     const ver=fr.locator('text=/^Verify$/').first();
     if(await ver.count()){ await ver.click({force:true,timeout:15000}).catch(e=>log('verr',e.message.slice(0,40))); log('verify'); }
     await sleep(9000);
     try{ log('FRAME',(await fr.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,140)); }catch(e){ log('frame gone'); }
   } else log('NO ANSWER');
 } else log('no challenge frame');
 await p.screenshot({path:'/tmp/dc7-after.png'});
 log('PAGE',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,300));
 log('URL',p.url());
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
