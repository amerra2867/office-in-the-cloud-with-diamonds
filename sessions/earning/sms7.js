const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(require('fs').readFileSync('/home/isomux/identities/grizzlysms.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://grizzlysms.com/authorization',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const ck=p.getByRole('button',{name:/Accept all cookie/i}).first();
 if(await ck.count()){ await ck.click().catch(()=>{}); await sleep(800); }
 await p.locator('input[placeholder="E-mail"]').fill(D.email);
 await p.locator('input[type=password]').fill(D.password);
 // wait for turnstile token
 for(let i=0;i<12;i++){
   await sleep(3000);
   const tok=await p.evaluate(()=>{const el=document.querySelector('input[name="cf-turnstile-response"]');return el?el.value.length:0;});
   console.log('turnstile token len',tok);
   if(tok>20) break;
 }
 await p.getByRole('button',{name:/^Authorization$/}).first().click();
 await sleep(10000);
 console.log('AFTER',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-after2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
