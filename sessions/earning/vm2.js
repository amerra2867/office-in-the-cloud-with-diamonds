const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://dashboard.voidmob.com/login',{waitUntil:'domcontentloaded'}); await sleep(6000);
 await p.locator('input[type=email]').fill('<office-client-mailbox>@euploading.com');
 await p.getByRole('button',{name:/Send sign-in code/i}).first().click();
 await sleep(8000);
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,16)})));
 console.log('F',JSON.stringify(f).slice(0,500));
 await p.screenshot({path:'/tmp/voidmob-code.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
