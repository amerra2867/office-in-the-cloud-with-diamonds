const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-grizzly',{channel:'chrome',headless:false,viewport:null,proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://grizzlysms.com/',{waitUntil:'domcontentloaded'}); await sleep(8000);
 await p.evaluate(()=>{document.querySelectorAll('.modal-v2__overlay,[role=dialog]').forEach(e=>e.remove());});
 const trig=p.getByText(/^Search \(\d+\)$/).first();
 console.log('search trigger',await trig.count());
 if(await trig.count()){ await trig.click({force:true}); await sleep(3000); }
 const si=p.locator('input[placeholder*="Search" i]').last();
 console.log('inputs',await p.locator('input').count());
 const vis=[];
 for(const el of await p.locator('input').all()){ const bb=await el.boundingBox(); if(bb&&bb.width>40) vis.push({el,bb,ph:await el.getAttribute('placeholder')}); }
 console.log('visible inputs',JSON.stringify(vis.map(v=>v.ph)));
 const search=vis.find(v=>/service|search/i.test(v.ph||''))||vis[vis.length-1];
 if(search){ await search.el.click(); await p.keyboard.type('discord',{delay:70}); await sleep(3500); }
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('DISCORD?',/discord/i.test(t));
 console.log('LINES',JSON.stringify(t.split('\n').filter(x=>/discord/i.test(x)).slice(0,6)));
 await p.screenshot({path:'/tmp/grizzly-search2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
