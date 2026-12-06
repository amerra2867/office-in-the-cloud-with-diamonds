const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('URL',p.url());
 const gh=p.getByRole('button',{name:/github/i}).first().or(p.getByRole('link',{name:/github/i}).first());
 console.log('gh btn',await gh.count());
 await gh.click().catch(e=>console.log('click',e.message.slice(0,50)));
 await sleep(9000);
 console.log('AFTER',p.url());
 const auth=p.getByRole('button',{name:/authorize|approve|continue/i}).first();
 if(await auth.isVisible().catch(()=>false)){ await auth.click(); console.log('authorized'); await sleep(10000); }
 console.log('FINAL',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/lounge-gh.png'});
 await ctx.close();
})();
