const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-smspva',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://smspva.com/signin.html',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const c=p.getByText(/Create an account/i).first().or(p.getByRole('link',{name:/Create an account|Sign Up/i}).first());
 console.log('create ctrl',await c.count());
 if(await c.count()){ await c.click({force:true}); await sleep(7000); }
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',id:e.id||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,14)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,800));
 await p.screenshot({path:'/tmp/smspva-signup2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
