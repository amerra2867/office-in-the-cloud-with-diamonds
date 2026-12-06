const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const fs=require('fs'); const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://openrouter.ai/',{waitUntil:'domcontentloaded'}); await sleep(7000);
 console.log('URL',p.url());
 const signin=p.getByRole('link',{name:/sign in|sign up/i}).first().or(p.getByRole('button',{name:/sign in|sign up/i}).first());
 console.log('signin', await signin.count());
 await signin.click().catch(e=>console.log('click',e.message.slice(0,50)));
 await sleep(6000);
 console.log('URL2',p.url());
 console.log('BTNS',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('button,a')].map(x=>x.innerText.trim()).filter(Boolean).slice(0,12))));
 await p.screenshot({path:'/home/isomux/earning/or-1.png'});
 await ctx.close();
})();
