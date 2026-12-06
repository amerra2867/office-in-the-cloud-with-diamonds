const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://grizzlysms.com/',{waitUntil:'domcontentloaded'}); await sleep(8000);
 // kill any modal
 for(let i=0;i<3;i++){
   const closed=await p.evaluate(()=>{
     const ov=[...document.querySelectorAll('.modal-v2__overlay,[role=dialog]')];
     ov.forEach(e=>e.remove());
     return ov.length;
   });
   if(!closed) break;
   await sleep(800);
 }
 await sleep(1500);
 const any=p.getByText(/^AnyOther$/).first();
 console.log('anyother',await any.count());
 if(await any.count()){ await any.click({force:true}); await sleep(5000); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 const i=t.indexOf('Country selection');
 console.log('LIST',t.slice(Math.max(0,i),i+420).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-any2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
