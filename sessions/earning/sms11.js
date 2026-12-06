const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.gmail-profile',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://smspva.com/signin.html',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const g=p.getByRole('button',{name:/Google/i}).first().or(p.getByText(/Google/i).first());
 console.log('google ctrl',await g.count());
 if(await g.count()){ await g.click().catch(e=>console.log('clickerr',e.message.slice(0,50))); await sleep(9000); }
 console.log('URL',p.url());
 const acct=p.locator('div[data-identifier], li[data-identifier], a[data-identifier]').first();
 if(await acct.count()){ console.log('choosing account'); await acct.click(); await sleep(10000); }
 console.log('URL2',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('TXT',t.slice(0,300).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/smspva-google.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
