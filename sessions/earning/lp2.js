const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gh-profile2',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/post/new',{waitUntil:'domcontentloaded'}); await sleep(8000);
 console.log('url',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,500).replace(/\n/g,' | '));
 const fields=await p.evaluate(()=>[...document.querySelectorAll('input,textarea,select,[contenteditable=true],[role=combobox]')].filter(i=>i.offsetWidth).map(i=>({t:i.tagName,type:i.type||'',name:i.name||'',al:i.getAttribute('aria-label')||'',ph:i.placeholder||'',ce:i.getAttribute('contenteditable')||''})));
 console.log('FIELDS',JSON.stringify(fields));
 const btns=await p.evaluate(()=>[...document.querySelectorAll('button,[role=button]')].filter(b=>b.offsetWidth).map(b=>(b.innerText||'').trim().slice(0,28)).filter(Boolean).slice(0,20));
 console.log('BTNS',JSON.stringify(btns));
 await p.screenshot({path:'/home/isomux/earning/lp-newpost.png',fullPage:true});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
