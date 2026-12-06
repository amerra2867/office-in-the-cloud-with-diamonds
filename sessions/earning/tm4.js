const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.tm-profile',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://taskmarket.dev/tasks/0x648b590e8fd21a326a443fb50be3b98baf3b1d9e7bbdd8f70b89d897df6d59fe',{waitUntil:'domcontentloaded'}); await sleep(9000);
 await p.getByRole('button',{name:/^sign in$/i}).first().click({force:true}).catch(()=>{}); await sleep(6000);
 const links=await p.evaluate(()=>[...document.querySelectorAll('a,button')].map(e=>({t:e.innerText.trim().slice(0,30),h:e.getAttribute('href')||''})).filter(x=>x.t&&/connect|wallet|sign|login|auth|enter|submit/i.test(x.t)).slice(0,10));
 console.log(JSON.stringify(links));
 await p.screenshot({path:'/home/isomux/earning/tm4.png'});
 await ctx.close();
})();
