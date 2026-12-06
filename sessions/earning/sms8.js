const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-smspva',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://smspva.com/signin.html',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const info=await p.evaluate(()=>({
   iframes:[...document.querySelectorAll('iframe')].map(f=>(f.src||'').slice(0,120)),
   scripts:[...document.querySelectorAll('script[src]')].map(s=>s.src).filter(s=>/captcha|recaptcha|turnstile|hcaptcha/i.test(s)).slice(0,5),
   sitekeys:[...document.querySelectorAll('[data-sitekey]')].map(e=>e.getAttribute('data-sitekey'))
 }));
 console.log(JSON.stringify(info));
 await p.screenshot({path:'/tmp/smspva-captcha.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
