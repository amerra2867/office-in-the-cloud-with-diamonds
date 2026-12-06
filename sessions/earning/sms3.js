const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(require('fs').readFileSync('/home/isomux/identities/smspva.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-smspva',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://smspva.com/',{waitUntil:'domcontentloaded'}); await sleep(6000);
 const si=p.getByRole('link',{name:/^Sign in$/i}).first();
 console.log('signin link',await si.count());
 if(await si.count()){ await si.click(); await sleep(6000); }
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button,form')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',ph:e.placeholder||'',id:e.id||'',txt:(e.innerText||'').trim().slice(0,18)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,800));
 const u=p.locator('input[name*=user i],input[name*=login i],input[type=text],input[type=email]').first();
 const pw=p.locator('input[type=password]').first();
 if(await u.count()&&await pw.count()){
   await u.fill(D.username); await pw.fill(D.password);
   const b=p.getByRole('button',{name:/sign in|login|войти|submit/i}).first();
   if(await b.count()) await b.click(); else await pw.press('Enter');
   await sleep(9000);
   console.log('AFTER',p.url());
 }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,260).replace(/\n/g,' | '));
 const m=t.match(/(balance|баланс)[^\n]{0,50}/i); console.log('BAL',m?m[0]:'none');
 await p.screenshot({path:'/tmp/smspva-login2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
