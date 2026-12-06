const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/onboarding/1',{waitUntil:'domcontentloaded'}); await sleep(9000);
 const vals={'Maya':'Rowan','Keller':'Hexen','Founder & CEO':'Founder','DemoBooker':'Isomux','demo-booker.app':'rowanhexen.com','Austin, or “Paris, France”':'Paris, France'};
 const inputs=await p.locator('form input[placeholder]').all();
 console.log('inputs',inputs.length);
 for(const el of inputs){
   const ph=await el.getAttribute('placeholder');
   const v=vals[ph];
   if(v) await el.fill(v).catch(()=>{});
 }
 await p.screenshot({path:'/home/isomux/earning/wiz4a.png'});
 await p.locator('form button[type=submit]').first().click().catch(e=>console.log('submit',e.message.slice(0,40)));
 await sleep(8000);
 console.log('URL',p.url());
 const nxt=await p.evaluate(()=>[...document.querySelectorAll('input[placeholder],textarea[placeholder],select')].map(e=>e.getAttribute('placeholder')||e.name||e.tagName));
 console.log('NEXT FIELDS',JSON.stringify(nxt).slice(0,400));
 console.log('TEXT>>',(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n').slice(0,250));
 await p.screenshot({path:'/home/isomux/earning/wiz4b.png'});
 await ctx.close();
})();
