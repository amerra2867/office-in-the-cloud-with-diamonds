const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://grizzlysms.com/',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const hasDiscord=await p.evaluate(()=>/discord/i.test(document.body.innerText));
 console.log('discord mentioned',hasDiscord);
 await p.screenshot({path:'/tmp/grizzly-home.png',fullPage:false});
 const li=p.getByRole('button',{name:/^Log In$/}).first().or(p.getByRole('link',{name:/^Log In$/}).first());
 console.log('login ctrl',await li.count());
 if(await li.count()){ await li.click(); await sleep(5000); }
 console.log('URL',p.url());
 const f=await p.evaluate(()=>[...document.querySelectorAll('input,button')].filter(e=>e.offsetWidth).map(e=>({t:e.tagName,type:e.type||'',n:e.name||'',id:e.id||'',ph:e.placeholder||'',txt:(e.innerText||'').trim().slice(0,16)})));
 console.log('FIELDS',JSON.stringify(f).slice(0,700));
 await p.screenshot({path:'/tmp/grizzly-login2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
