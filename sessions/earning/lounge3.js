const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.lounge-profile3',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('URL',p.url());
 const tf=p.locator('input[type=text]'); const n=await tf.count(); console.log('texts',n);
 const val=['Rowan','Hexen','rowanhexen'];
 for(let i=0;i<Math.min(n,3);i++){ await tf.nth(i).fill(val[i]).catch(()=>{}); }
 await p.locator('input[type=email]').first().fill('<mailbox>@proton.me').catch(()=>{});
 await p.screenshot({path:'/home/isomux/earning/lounge3a.png'});
 const btn=p.getByRole('button',{name:/join|sign up|continue|submit|request/i}).last();
 console.log('btn',await btn.innerText().catch(()=>'?'));
 await btn.click().catch(e=>console.log('click',e.message.slice(0,50)));
 await sleep(9000);
 console.log('AFTER',p.url());
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/lounge3b.png'});
 await ctx.close();
})();
