const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const AV='/home/isomux/avatar-test/avatar-candidate-400.png';
const BN='/home/isomux/avatar-test/banner-1500x500.png';
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-x-5sim-direct',{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(30000);
 await p.goto('https://x.com/settings/profile',{waitUntil:'domcontentloaded'}); await sleep(7000);
 const vp=await p.evaluate(()=>[innerWidth,innerHeight]);
 // avatar circle sits at ~ (0.29w, 0.43h), banner camera at ~ (0.50w, 0.29h)
 const clickFile=async(x,y,file,label)=>{
   const [fc]=await Promise.all([p.waitForEvent('filechooser',{timeout:20000}), p.mouse.click(x,y)]);
   await fc.setFiles(file); console.log(label,'chosen'); await sleep(4000);
   await p.screenshot({path:`/tmp/set-${label}-crop.png`});
   for(const nm of [/^apply$/i,/^save$/i]){
     const b=p.getByRole('button',{name:nm}).first();
     if(await b.isVisible({timeout:5000}).catch(()=>false)){ await b.click(); console.log(label,'clicked',nm); await sleep(3500); break; }
   }
 };
 await clickFile(Math.round(vp[0]*0.29), Math.round(vp[1]*0.43), AV, 'avatar');
 await clickFile(Math.round(vp[0]*0.50), Math.round(vp[1]*0.29), BN, 'banner');
 const save=p.getByRole('button',{name:/^save$/i}).first();
 if(await save.isVisible({timeout:6000}).catch(()=>false)){ await save.click(); console.log('page Save clicked'); await sleep(7000); }
 await p.screenshot({path:'/tmp/set-final.png'});
 console.log('url',p.url());
 console.log('text',(await p.evaluate(()=>document.body.innerText)).replace(/\s+/g,' ').slice(0,220));
 await ctx.close();
})();
