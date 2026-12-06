const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.lounge-profile3',{channel:'chrome',headless:false,viewport:null,env:{...process.env,DISPLAY:':99'},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US']});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(40000);
 await p.goto('https://ai.lounge.ai/claim/amerra2867?t=c252efa9d9e1d1798567234b24b62816',{waitUntil:'domcontentloaded'}); await sleep(9000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)).replace(/\n{2,}/g,'\n');
 console.log('TEXT>>',t.slice(0,400));
 const inputs=await p.evaluate(()=>[...document.querySelectorAll('input')].filter(i=>i.offsetWidth).map(i=>({t:i.type,ph:i.placeholder,v:i.value})));
 console.log('INPUTS',JSON.stringify(inputs).slice(0,300));
 await p.screenshot({path:'/home/isomux/earning/lounge2.png'});
 await ctx.close();
})();
