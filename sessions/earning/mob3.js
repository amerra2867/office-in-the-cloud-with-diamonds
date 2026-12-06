const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/mob-log.txt';
const ANS='/tmp/mob-answer.json';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const D=JSON.parse(fs.readFileSync('/home/isomux/identities/discord-draft.json','utf8'));
(async()=>{
 fs.writeFileSync(LOG,'start\n'); try{fs.unlinkSync(ANS);}catch(e){}
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(12000);
 log('loaded');
 await p.locator('input[name=email]').fill(D.email);
 await p.locator('input[name=global_name]').fill(D.display);
 await p.locator('input[name=username]').fill(D.username);
 await p.locator('input[name=password]').fill(D.password);
 log('fields');
 // DOB
 const combos=p.locator('[role=combobox]');
 const n=await combos.count();
 log('combos',n);
 if(n){
   for(const [label,needle] of [['Month','March'],['Day','11'],['Year','1991']]){
     const c=combos.filter({hasText:''}).nth(0);
     const cb=p.locator(`[role=combobox][aria-label="${label}"]`);
     const box=await cb.boundingBox();
     if(box){ await p.touchscreen.tap(box.x+box.width/2, box.y+box.height/2); await sleep(600);
       for(let i=0;i<40;i++){ const t=await cb.innerText(); if(t&&t.trim().toLowerCase().startsWith(needle.toLowerCase()))break; await p.keyboard.press('ArrowDown'); await sleep(380);} 
       await p.keyboard.press('Enter'); await sleep(400); log('dob',label,await cb.innerText()); }
   }
 } else {
   const sels=await p.locator('select').all();
   log('selects',sels.length);
 }
 const chk=await p.evaluate(()=>{const c=[...document.querySelectorAll('input[type=checkbox]')];c.forEach(x=>{if(!x.checked)x.click()});const b=document.querySelector('button[type=submit]');if(b)b.scrollIntoView({block:'center'});return {checks:c.map(x=>x.checked),dis:b?b.disabled:null};});
 log('checks',JSON.stringify(chk));
 await sleep(800);
 await p.locator('button[type=submit]').click();
 log('submitted');
 await sleep(24000);
 const fr=p.frames().find(f=>f.url().includes('frame=challenge'));
 if(!fr){ log('NO CHALLENGE FRAME'); const t=await p.evaluate(()=>document.body.innerText); log(t.replace(/\n+/g,' | ').slice(0,300)); await ctx.close(); return; }
 const canvas=fr.locator('canvas').first();
 const box=await canvas.boundingBox();
 log('canvas',JSON.stringify(box));
 const fEl=await p.locator('iframe').filter({has:p.locator('xpath=.')}).elementHandles().catch(()=>[]);
 const big=p.locator('iframe').last();
 await big.screenshot({path:'/tmp/mob-frame.png'});
 await sleep(6000);
 await big.screenshot({path:'/tmp/mob-frame.png'});
 log('READY');
 const t0=Date.now();
 let ans=null;
 while(Date.now()-t0<240000){ if(fs.existsSync(ANS)){ try{ans=JSON.parse(fs.readFileSync(ANS,'utf8'));}catch(e){} if(ans&&ans.end)break;} await sleep(1500); }
 if(!ans){ log('NO ANSWER'); await ctx.close(); return; }
 const pt=(f)=>({x:box.x+f[0]*box.width, y:box.y+f[1]*box.height});
 const A=pt(ans.start), B=pt(ans.end);
 log('drag',JSON.stringify(A),JSON.stringify(B));
 await p.mouse.move(A.x,A.y); await p.mouse.down(); await sleep(320);
 const N=24;
 for(let i=1;i<=N;i++){ const t=i/N; await p.mouse.move(A.x+(B.x-A.x)*t, A.y+(B.y-A.y)*t); await sleep(45); }
 await sleep(200); await p.mouse.up(); await sleep(2500);
 await big.screenshot({path:'/tmp/mob-dropped.png'});
 const ver=fr.locator("text=/^Verify$/").first();
 if(await ver.count()){ await ver.click(); log('verify clicked'); } else { log('no verify'); }
 await sleep(8000);
 let res='';
 try{ res=await fr.locator('body').innerText(); }catch(e){ res='frame gone'; }
 log('RESULT',String(res).replace(/\n+/g,' | ').slice(0,200));
 await p.screenshot({path:'/tmp/mob-final.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
