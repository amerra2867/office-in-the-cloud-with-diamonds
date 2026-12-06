const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const D=JSON.parse(require('fs').readFileSync('/home/isomux/identities/ugig.json','utf8'));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-ugig',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ugig.net/login',{waitUntil:'domcontentloaded'}); await sleep(7000);
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,18)})));
 console.log('F',JSON.stringify(f).slice(0,600));
 const email=p.locator('input[type=email],input[name=email]').first();
 const pass=p.locator('input[type=password]').first();
 if(await email.count()&&await pass.count()){
   await email.fill(D.email); await pass.fill(D.password);
   await p.getByRole('button',{name:/sign in|log in/i}).first().click().catch(()=>pass.press('Enter'));
   await sleep(9000);
 }
 console.log('AFTER',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/ugig-login.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
