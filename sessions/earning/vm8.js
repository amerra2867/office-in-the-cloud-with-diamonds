const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/wallet',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const five=p.getByRole('button',{name:/^\$5$/}).first();
 if(await five.count()){ await five.click(); await sleep(1500); }
 const btc=p.getByText(/^BTC$/).first();
 console.log('btc ctrl',await btc.count());
 if(await btc.count()){ await btc.click({force:true}); await sleep(5000); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 const i=t.search(/BTC|bitcoin|address/i);
 console.log('TXT',t.slice(Math.max(0,i-100),i+500).replace(/\n/g,' | '));
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',txt:(e.innerText||'').trim().slice(0,24),v:(e.value||'').slice(0,60)})));
 console.log('F',JSON.stringify(f).slice(0,800));
 await p.screenshot({path:'/tmp/voidmob-btc.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
