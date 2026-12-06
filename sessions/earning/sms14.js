const fs=require('fs');
const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(fs.readFileSync('/home/isomux/identities/grizzlysms.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://grizzlysms.com/registration',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const ck=p.getByRole('button',{name:/Accept all cookie/i}).first();
 if(await ck.count()){ await ck.click().catch(()=>{}); await sleep(600); }
 await p.locator('#registration-name').fill('Rowan Hexen');
 await p.locator('#registration-email').fill(D.email);
 await p.locator('#registration-telegram').fill('@amerra2867');
 await p.locator('#registration-password').fill(D.password);
 await p.locator('#registration-confirmPassword').fill(D.password).catch(async()=>{ const all=p.locator('input[type=password]'); await all.nth(1).fill(D.password); });
 // checkboxes
 const boxes=await p.locator('input[type=checkbox]').all();
 console.log('checkboxes',boxes.length);
 for(const b of boxes){ if(!(await b.isChecked().catch(()=>true))) await b.check({force:true}).catch(()=>{}); }
 for(let i=0;i<10;i++){ await sleep(3000); const tok=await p.evaluate(()=>{const e=document.querySelector('input[name="cf-turnstile-response"]');return e?e.value.length:0;}); if(tok>20){console.log('turnstile',tok);break;} }
 const btn=p.getByRole('button',{name:/Registration|Register|Sign Up/i}).last();
 console.log('btn',await btn.count(),(await btn.innerText().catch(()=>'')).trim());
 await btn.click({force:true}).catch(e=>console.log('clickerr',e.message.slice(0,60)));
 await sleep(10000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/grizzly-signup2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
