const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(require('fs').readFileSync('/home/isomux/identities/grizzlysms.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://grizzlysms.com/authorization',{waitUntil:'domcontentloaded'}); await sleep(6000);
 await p.locator('input[placeholder="E-mail"]').fill(D.email);
 await p.locator('input[type=password]').fill(D.password);
 await p.getByRole('button',{name:/^Authorization$/}).first().click();
 await sleep(9000);
 console.log('AFTER',p.url());
 let t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,240).replace(/\n/g,' | '));
 const m=t.match(/(balance|баланс)[^\n]{0,40}/i); console.log('BAL',m?m[0]:'none');
 // look for discord in the catalog
 const s=p.locator('input[placeholder*="Search"]').first();
 if(await s.count()){ await s.fill('discord'); await sleep(3000);
   t=(await p.evaluate(()=>document.body.innerText)||'');
   console.log('DISCORD?',/discord/i.test(t));
   const lines=t.split('\n').filter(x=>/discord/i.test(x)).slice(0,6);
   console.log('LINES',JSON.stringify(lines));
 }
 await p.screenshot({path:'/tmp/grizzly-after.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
