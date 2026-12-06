const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const c=JSON.parse(fs.readFileSync('/home/isomux/identities/openrouter.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://openrouter.ai/sign-up',{waitUntil:'domcontentloaded'}); await sleep(9000);
 const t=p.locator('input[type=text]');
 if(await t.count()){ await t.nth(0).fill('Rowan'); if(await t.count()>1) await t.nth(1).fill('Hexen'); }
 await p.locator('input[type=email]').first().fill(c.email);
 await p.locator('input[type=password]').first().fill(c.password);
 const cb=p.locator('input[type=checkbox]').first();
 if(await cb.count()) await cb.check({force:true}).catch(()=>{});
 const b=p.getByRole('button',{name:/create account|sign up|continue|submit/i}).last();
 await b.click().catch(e=>console.log('click',e.message.slice(0,40)));
 await sleep(11000);
 console.log('URL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,260));
 await p.screenshot({path:'/home/isomux/earning/or-signup3.png'});
 await ctx.close();
})();
