const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/signup',{waitUntil:'domcontentloaded'}); await sleep(8000);
 const gh=p.getByRole('button',{name:/github/i}).first();
 if(await gh.count()) { await gh.click().catch(()=>{}); await sleep(9000); }
 console.log('URL',p.url());
 const has=await p.locator('form input[placeholder]').count();
 console.log('fields',has);
 if(has){
   const vals={'Maya':'Rowan','Keller':'Hexen','Founder & CEO':'Founder','DemoBooker':'Isomux','demo-booker.app':'rowanhexen.com'};
   for(const el of await p.locator('form input[placeholder]').all()){
     const ph=await el.getAttribute('placeholder'); const v=vals[ph] || (ph&&ph.startsWith('Austin')?'Paris, France':null);
     if(v) await el.fill(v).catch(()=>{});
   }
   await p.screenshot({path:'/home/isomux/earning/wiz5a.png'});
   await p.locator('form button[type=submit]').first().click().catch(()=>{});
   await sleep(9000);
   console.log('AFTER',p.url());
   const nxt=await p.evaluate(()=>[...document.querySelectorAll('input[placeholder],textarea,select')].filter(e=>e.offsetWidth).map(e=>e.getAttribute('placeholder')||e.name||e.tagName).slice(0,10));
   console.log('NEXT',JSON.stringify(nxt));
   await p.screenshot({path:'/home/isomux/earning/wiz5b.png'});
 }
 await ctx.close();
})();
