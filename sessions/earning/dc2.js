const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const pw='Dc-'+Math.random().toString(36).slice(2,14)+'!7q';
 await p.locator('input[name=email]').fill('<mailbox>@proton.me');
 await p.locator('input[name=global_name]').fill('Rowan Hexen');
 await p.locator('input[name=username]').fill('rowanhexen').catch(()=>{});
 await p.locator('input[name=password]').fill(pw);
 const sels=p.locator('select');
 const n=await sels.count();
 if(n>=3){ await sels.nth(0).selectOption({index:3}); await sels.nth(1).selectOption({index:15}); await sels.nth(2).selectOption({label:'1994'}); }
 const cbs=p.locator('input[type=checkbox]');
 if(await cbs.count()) await cbs.nth(0).check({force:true}).catch(()=>{});
 fs.writeFileSync('/home/isomux/identities/discord-draft.json',JSON.stringify({email:'<mailbox>@proton.me',username:'rowanhexen',display:'Rowan Hexen',password:pw,created:'2026-12-04'},null,1),{mode:0o600});
 await p.screenshot({path:'/home/isomux/earning/dc2.png'});
 console.log('filled; selects',n,'captcha?', await p.locator('iframe[title*="captcha" i], #hcaptcha, [class*=captcha]').count());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(-200));
 await sleep(2000);
 await ctx.close();
})();
