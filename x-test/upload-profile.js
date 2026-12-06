const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const what=process.argv[2]||'probe';
const file=process.argv[3];
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://x.com/settings/profile',{waitUntil:'domcontentloaded'}); await sleep(6000);
 const boxes=await p.evaluate(()=>[...document.querySelectorAll('input[type=file]')].map((i,n)=>{const r=i.getBoundingClientRect();const sec=i.closest('[data-testid]');return {n,y:r.y,testid:sec?sec.getAttribute('data-testid'):null,accept:i.accept}}));
 console.log('files',JSON.stringify(boxes));
 if(what==='probe'){ await p.screenshot({path:'/tmp/x-set-0.png'}); await ctx.close(); return; }
 // banner = first input (top), avatar = second
 const idx = what==='banner' ? 0 : 1;
 await p.locator('input[type=file]').nth(idx).setInputFiles(file);
 await sleep(4000);
 console.log('after set:',p.url(),(await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,200));
 await p.screenshot({path:`/tmp/x-set-${what}-1.png`});
 // crop modal: Apply / Save buttons inside a dialog
 for (const name of [/^apply$/i,/^save$/i]) {
   const b=p.getByRole('button',{name}).first();
   if(await b.isVisible({timeout:4000}).catch(()=>false)){ await b.click().catch(()=>{}); console.log('clicked',name); await sleep(3000); break; }
 }
 await p.screenshot({path:`/tmp/x-set-${what}-2.png`});
 console.log('state:',(await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,200));
 if(what==='save'){
   const s=p.getByRole('button',{name:/^save$/i}).first();
   if(await s.isVisible({timeout:5000}).catch(()=>false)){ await s.click(); console.log('clicked page Save'); await sleep(6000); }
   console.log('after save:',p.url(),(await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,200));
   await p.screenshot({path:'/tmp/x-set-save.png'});
 }
 await ctx.close();
})();
