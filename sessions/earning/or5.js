const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const c=JSON.parse(fs.readFileSync('/home/isomux/identities/openrouter.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.or-profile',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://openrouter.ai/sign-up',{waitUntil:'domcontentloaded'}); await sleep(12000);
 const t=p.locator('input[type=text]');
 await t.nth(0).fill('Rowan'); await t.nth(1).fill('Hexen'); await t.nth(2).fill(c.email);
 await p.locator('input[type=password]').first().fill(c.password);
 await p.locator('input[type=checkbox]').first().check({force:true}).catch(()=>{});
 await p.getByRole('button',{name:/^continue$/i}).first().click();
 await sleep(12000);
 console.log('URL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,400));
 await p.screenshot({path:'/home/isomux/earning/or5.png'});
 await ctx.close();
})();
