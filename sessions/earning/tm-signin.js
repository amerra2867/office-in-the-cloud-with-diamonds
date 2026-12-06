const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.tm-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://taskmarket.dev/tasks/0x648b590e8fd21a326a443fb50be3b98baf3b1d9e7bbdd8f70b89d897df6d59fe',{waitUntil:'domcontentloaded'}); await sleep(8000);
 await p.getByRole('button',{name:/^sign in$/i}).first().click().catch(e=>console.log('click',e.message.slice(0,40)));
 await sleep(7000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n');
 console.log('TEXT>>',t.slice(0,500));
 console.log('BTNS',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('button')].map(b=>b.innerText.trim()).filter(Boolean).slice(0,14))));
 await p.screenshot({path:'/home/isomux/earning/tm-signin.png'});
 await ctx.close();
})();
