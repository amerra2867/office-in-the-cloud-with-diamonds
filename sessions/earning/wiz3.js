const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://ai.lounge.ai/onboarding/1',{waitUntil:'domcontentloaded'}); await sleep(9000);
 const r=await p.evaluate(()=>{
   const out={url:location.href, items:[]};
   const walk=(root)=>{
     for(const el of root.querySelectorAll('*')){
       if(el.shadowRoot) walk(el.shadowRoot);
       const t=(el.innerText||'').trim().slice(0,30);
       const tag=el.tagName.toLowerCase();
       if((tag==='button'||tag==='input'||tag==='textarea'||tag==='select'||el.getAttribute('role')==='button'||el.isContentEditable)&&el.offsetWidth)
         out.items.push({tag,role:el.getAttribute('role')||'',al:el.getAttribute('aria-label')||'',ph:el.placeholder||'',t});
     }
   };
   walk(document);
   out.text=(document.body.innerText||'').replace(/\n{2,}/g,'\n').slice(0,400);
   out.shadowHosts=[...document.querySelectorAll('*')].filter(e=>e.shadowRoot).length;
   return out;
 });
 console.log('SHADOWS',r.shadowHosts);
 console.log('ITEMS',JSON.stringify(r.items.slice(0,12)).slice(0,600));
 console.log('TEXT>>',r.text.slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/wiz3.png'});
 await ctx.close();
})();
