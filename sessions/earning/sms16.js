const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://grizzlysms.com/',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const any=p.getByText(/^AnyOther$/).first();
 console.log('anyother',await any.count());
 if(await any.count()){ await any.click(); await sleep(5000); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 const i=t.indexOf('Country selection');
 console.log('LIST',t.slice(Math.max(0,i),i+500).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-any.png'});
 // top up link
 const tu=p.getByText(/^Top Up$/).first();
 console.log('topup ctrl',await tu.count());
 if(await tu.count()){ await tu.click(); await sleep(6000); console.log('tu url',p.url());
   const t2=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
   console.log('TU',t2.slice(0,400).replace(/\n/g,' | '));
   await p.screenshot({path:'/tmp/grizzly-tu.png'});
 }
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
