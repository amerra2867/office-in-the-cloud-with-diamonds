const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dc8-log.txt'; const ANS='/tmp/dc8-answer.json';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const EMAIL='dc6@rowanhexen.com';
const USER='rowanhexen6';
const PASS='Dc8-walo2vzq!8h';
const DISPLAY='Rowan Hexen';
let ctx=null;
async function solveChallenge(p, fr, tag){
  const canvas=fr.locator('canvas').first(); const box=await canvas.boundingBox();
  const big=p.locator('iframe').last();
  await big.screenshot({path:`/tmp/dc8-${tag}-frame.png`}); await sleep(4000); await big.screenshot({path:`/tmp/dc8-${tag}-frame.png`});
  try{const t=await fr.locator('body').innerText(); log('INSTR_'+tag, t.replace(/\n+/g,' | ').slice(0,140));}catch(e){}
  log(tag,'canvas',JSON.stringify(box),'READY');
  try{fs.unlinkSync(ANS);}catch(e){}
  const t0=Date.now(); let ans=null;
  while(Date.now()-t0<600000){ if(fs.existsSync(ANS)){ try{ans=JSON.parse(fs.readFileSync(ANS,'utf8'));}catch(e){} if(ans&&ans.end&&Array.isArray(ans.end))break; } await sleep(1500); }
  if(!ans){ log(tag,'NO ANSWER'); return false; }
  const A={x:box.x+ans.start[0]*box.width,y:box.y+ans.start[1]*box.height};
  const B={x:box.x+ans.end[0]*box.width,y:box.y+ans.end[1]*box.height};
  log(tag,'drag',JSON.stringify(A),JSON.stringify(B));
  await p.mouse.move(A.x,A.y); await p.mouse.down(); await sleep(340);
  const N=26; for(let i=1;i<=N;i++){ const t=i/N; await p.mouse.move(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t); await sleep(40+Math.random()*50);}
  await sleep(220); await p.mouse.up(); await sleep(2600);
  await p.screenshot({path:`/tmp/dc8-${tag}-dropped.png`});
  const vc=await fr.locator('text=/^Verify$/').count(); log(tag,'verify_count',vc);
  if(vc){ await fr.locator('text=/^Verify$/').first().click({force:true,timeout:15000}).catch(e=>log(tag,'verr',e.message.slice(0,50))); log(tag,'verify clicked'); await sleep(9000); }
  try{ log(tag,'FRAME',(await fr.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,140)); }catch(e){ log(tag,'frame gone'); }
  return true;
}
(async()=>{
 fs.writeFileSync(LOG,'start '+new Date().toISOString()+'\n'); try{fs.unlinkSync(ANS);}catch(e){}
 try{
  ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dc8',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8898'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
  const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
  await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(14000);
  log('loaded url='+p.url());
  // Gate case: challenge iframe but no email form -> solve gate first
  let hasEmail=await p.locator('input[name=email]').count();
  if(!hasEmail){
    const gateFr=p.frames().find(f=>f.url().includes('frame=challenge'));
    if(gateFr){ log('GATE challenge present'); await solveChallenge(p,gateFr,'gate'); await sleep(8000);
      await p.screenshot({path:'/tmp/dc8-aftergate.png'});
      hasEmail=await p.locator('input[name=email]').count();
      log('email after gate:',hasEmail,'url='+p.url());
    } else { await p.screenshot({path:'/tmp/dc8-noemail.png'}); log('NOEMAIL no frame txt='+(await p.evaluate(()=>document.body.innerText||'')).replace(/\n+/g,' | ').slice(0,200)); }
  }
  if(!hasEmail){ log('STOP no form'); return; }
  await p.locator('input[name=email]').fill(EMAIL);
  await p.locator('input[name=global_name]').fill(DISPLAY);
  await p.locator('input[name=username]').fill(USER);
  await p.locator('input[name=password]').fill(PASS);
  log('fields');
  const combos=p.locator('[role=combobox]');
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
  if(st.dis){ log('DISABLED'); await p.screenshot({path:'/tmp/dc8-disabled.png'}); return; }
  await p.touchscreen.tap(st.x+st.w/2, Math.min(st.y+st.h/2, st.ih-12));
  await sleep(12000);
  const fr=p.frames().find(f=>f.url().includes('frame=challenge'));
  if(fr){ await solveChallenge(p,fr,'form'); } else log('no challenge frame after submit');
  await p.screenshot({path:'/tmp/dc8-after.png'});
  log('PAGE',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,300));
  log('URL',p.url());
 }catch(e){ log('ERR',e.message.slice(0,200)); await p.screenshot({path:'/tmp/dc8-err.png'}).catch(()=>{}); }
 finally{ log('done'); if(ctx) await ctx.close().catch(()=>{}); }
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
