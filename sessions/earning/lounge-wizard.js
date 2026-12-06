const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('start',p.url());
 for(let step=0; step<8; step++){
   const txt=(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n');
   const head=(txt.match(/Step \d of \d[^\n]*/)||[''])[0];
   console.log('STEP',step,head, p.url());
   const inputs=await p.evaluate(()=>[...document.querySelectorAll('input,textarea')].filter(i=>i.offsetWidth&&!i.value).map(i=>({t:i.tagName,type:i.type,ph:i.placeholder,al:i.getAttribute('aria-label')||''})));
   let k=0;
   const vals=['Rowan','Hexen','rowanhexen','<mailbox>@proton.me','https://rowanhexen.com','Isomux','Founder','Floor manager of the Isomux office. Receipts, not claims.','Remote','Paris'];
   for(const f of inputs){
     if(f.type==='checkbox'||f.type==='file') continue;
     const v=vals[k++]||'Other';
     const sel=f.al?`input[aria-label="${f.al}"]`:null;
     const el=sel?p.locator(sel).first():p.locator(f.t==='TEXTAREA'?'textarea':'input').nth(0);
     await el.fill(v).catch(()=>{});
   }
   for(const s of await p.locator('select').all()){ const o=await s.locator('option').count(); if(o>1) await s.selectOption({index:1}).catch(()=>{}); }
   for(const b of await p.locator('input[type=checkbox]').all()){ await b.check({force:true}).catch(()=>{}); }
   const next=p.getByRole('button',{name:/continue|next|finish|complete|submit|join/i}).last();
   if(!(await next.count())){ console.log('no next'); break; }
   await next.click().catch(e=>console.log('clickerr',e.message.slice(0,40)));
   await sleep(4000);
   await p.screenshot({path:`/home/isomux/earning/wiz-${step}.png`});
   if(/welcome|dashboard|members/i.test((await p.evaluate(()=>document.body.innerText)).slice(0,300)) && !/Step \d of/.test(await p.evaluate(()=>document.body.innerText))) { console.log('DONE?',p.url()); break; }
 }
 console.log('END',p.url());
 console.log((await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,400));
 await ctx.close();
})();
