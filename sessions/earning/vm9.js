const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/wallet',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const btc=p.getByText(/^BTC$/).first();
 if(await btc.count()){ await btc.click({force:true}); await sleep(4000); }
 const pay=p.locator('button:has-text("Pay with Bitcoin")').first();
 console.log('pay ctrl',await pay.count());
 if(await pay.count()){ await pay.click({force:true}); await sleep(8000); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,900).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/voidmob-addr.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
