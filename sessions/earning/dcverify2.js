const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const LOG='/tmp/dcv-log.txt'; const ANS='/tmp/dcv-answer.json';
const log=(...a)=>{const s=a.join(' ');fs.appendFileSync(LOG,s+'\n');console.log(s);};
const links=JSON.parse(fs.readFileSync('/tmp/dc-links.json','utf8'));
(async()=>{
 fs.writeFileSync(LOG,'start\n'); try{fs.unlinkSync(ANS);}catch(e){}
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-dcmob',{
   channel:'chrome',headless:false,proxy:{server:'http://127.0.0.1:8899'},
   viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,
   userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36',
   args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto(links[1],{waitUntil:'domcontentloaded'}); await sleep(10000);
 log('URL',p.url().slice(0,60));
 const cbs=await p.locator('iframe[src*="frame=checkbox"]').all();
 for(const f of cbs){ const bb=await f.boundingBox(); if(!bb||bb.width<10) continue;
   await p.mouse.click(bb.x+30,bb.y+bb.height/2); log('checkbox clicked'); await sleep(8000); break; }
 await sleep(3000);
 const fr=p.frames().find(f=>f.url().includes('frame=challenge'));
 if(fr){
   const canvas=fr.locator('canvas').first(); const box=await canvas.boundingBox();
   const big=p.locator('iframe').last();
   await big.screenshot({path:'/tmp/dcv-frame.png'}); await sleep(5000); await big.screenshot({path:'/tmp/dcv-frame.png'});
   log('canvas',JSON.stringify(box),'READY');
   const t0=Date.now(); let ans=null;
   while(Date.now()-t0<150000){ if(fs.existsSync(ANS)){ try{ans=JSON.parse(fs.readFileSync(ANS,'utf8'));}catch(e){} if(ans&&ans.end)break;} await sleep(1500); }
   if(ans){
     const A={x:box.x+ans.start[0]*box.width,y:box.y+ans.start[1]*box.height};
     const B={x:box.x+ans.end[0]*box.width,y:box.y+ans.end[1]*box.height};
     log('drag',JSON.stringify(A),JSON.stringify(B));
     await p.mouse.move(A.x,A.y); await p.mouse.down(); await sleep(320);
     const N=24; for(let i=1;i<=N;i++){ const t=i/N; await p.mouse.move(A.x+(B.x-A.x)*t,A.y+(B.y-A.y)*t); await sleep(45);} 
     await sleep(200); await p.mouse.up(); await sleep(2500);
     const ver=fr.locator("text=/^Verify$/").first(); if(await ver.count()){ await ver.click(); log('verify'); }
     await sleep(8000);
     try{ log('FRAME',(await fr.locator('body').innerText()).replace(/\n+/g,' | ').slice(0,140)); }catch(e){ log('frame gone'); }
   }
 } else log('no challenge frame');
 await p.screenshot({path:'/tmp/dcv-after.png'});
 log('PAGE',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,200));
 // re-check the gate
 await p.goto('https://discord.com/channels/@me',{waitUntil:'domcontentloaded'}); await sleep(12000);
 log('GATE',(await p.evaluate(()=>document.body.innerText)||'').replace(/\n+/g,' | ').slice(0,200));
 await p.screenshot({path:'/tmp/dcv-gate.png'});
 log('done');
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);try{fs.appendFileSync(LOG,'ERR '+e.message+'\n');}catch(_){}});
