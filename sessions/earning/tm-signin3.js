const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.tm-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://taskmarket.dev/tasks/0x648b590e8fd21a326a443fb50be3b98baf3b1d9e7bbdd8f70b89d897df6d59fe',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const btns=p.getByRole('button',{name:/^sign in$/i});
 console.log('count',await btns.count());
 for(let i=0;i<await btns.count();i++){ await btns.nth(i).click({force:true}).catch(()=>{}); await sleep(2500);
   const t=await p.evaluate(()=>document.body.innerText);
   if(/wallet|connect|email|sign in with/i.test(t)){ console.log('MODAL at',i, t.slice(0,200).replace(/\n/g,' ')); break; }
 }
 await p.screenshot({path:'/home/isomux/earning/tm-signin3.png'});
 await ctx.close();
})();
