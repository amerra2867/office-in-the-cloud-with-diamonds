const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.discord-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://discord.com/register',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const d=JSON.parse(require('fs').readFileSync('/home/isomux/identities/discord-draft.json','utf8'));
 await p.locator('input[name=email]').fill(d.email);
 await p.locator('input[name=global_name]').fill(d.display);
 await p.locator('input[name=username]').fill(d.username).catch(()=>{});
 await p.locator('input[name=password]').fill(d.password);
 const sels=p.locator('select'); if(await sels.count()>=3){ await sels.nth(0).selectOption({index:3}); await sels.nth(1).selectOption({index:15}); await sels.nth(2).selectOption({label:'1994'}); }
 for (let i=0;i<await p.locator('input[type=checkbox]').count();i++){ await p.locator('input[type=checkbox]').nth(i).check({force:true}).catch(()=>{}); }
 await p.getByRole('button',{name:/create account/i}).first().click().catch(e=>console.log('click',e.message.slice(0,40)));
 await sleep(9000);
 console.log('URL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/dc3.png'});
 await ctx.close();
})();
