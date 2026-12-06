const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execFileSync } = require('child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function readCode(){
  try{
    const out=execFileSync('python3',['/home/isomux/mail/check.py','--read','0'],{encoding:'utf8',timeout:60000});
    if(!/voidmob/i.test(out)) return null;
    const m=out.match(/enter this code[^0-9]*(\d{6})/i) || out.match(/\b(\d{6})\b/);
    return m?m[1]:null;
  }catch(e){ return null; }
}
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/login',{waitUntil:'domcontentloaded'}); await sleep(6000);
 await p.locator('input[type=email]').fill('<office-client-mailbox>@euploading.com');
 await p.getByRole('button',{name:/Send sign-in code/i}).first().click();
 await sleep(6000);
 let code=null;
 for(let i=0;i<12;i++){ code=readCode(); if(code) break; await sleep(5000); }
 console.log('code',code);
 if(!code){ await p.screenshot({path:'/tmp/voidmob-nocode.png'}); await ctx.close(); return; }
 await p.locator('input[placeholder*="6-digit"]').fill(code);
 await p.getByRole('button',{name:/^Sign in$/}).first().click();
 await sleep(12000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('DASH',t.slice(0,500).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/voidmob-in.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
