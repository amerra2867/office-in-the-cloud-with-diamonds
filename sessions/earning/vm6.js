const { chromium } = require('/home/isomux/pw-stealth/node_modules/patchright');
const { execFileSync } = require('child_process');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function newest(){
  try{
    const out=execFileSync('python3',['/home/isomux/mail/check.py'],{encoding:'utf8',timeout:60000});
    const lines=out.split('\n').filter(l=>/^\s+\d+\s+\w+\s+/.test(l));
    return lines.length?lines[0]:'';
  }catch(e){ return ''; }
}
function readNewestCode(){
  try{
    const out=execFileSync('python3',['/home/isomux/mail/check.py','--read','0'],{encoding:'utf8',timeout:60000});
    if(!/voidmob/i.test(out)) return null;
    const m=out.match(/enter this code[^0-9]*(\d{6})/i);
    return m?m[1]:null;
  }catch(e){ return null; }
}
(async()=>{
 const ctx=await chromium.launchPersistentContext('/home/isomux/.pw-voidmob2',{channel:'chrome',headless:false,viewport:{width:1280,height:900},proxy:{server:'http://127.0.0.1:8899'},args:['--no-sandbox','--lang=en-US'],env:{...process.env,DISPLAY:':99'}});
 const p=ctx.pages()[0]||await ctx.newPage(); p.setDefaultTimeout(45000);
 await p.goto('https://dashboard.voidmob.com/login',{waitUntil:'domcontentloaded'}); await sleep(6000);
 const before=newest();
 console.log('before',before.slice(0,60));
 await p.locator('input[type=email]').fill('<office-client-mailbox>@euploading.com');
 await p.getByRole('button',{name:/Send sign-in code/i}).first().click();
 let code=null;
 for(let i=0;i<14;i++){
   await sleep(5000);
   const cur=newest();
   if(cur && cur!==before && /voidmob/i.test(cur)){ code=readNewestCode(); if(code) break; }
 }
 console.log('code',code);
 if(!code){ await ctx.close(); return; }
 await p.locator('input[placeholder*="6-digit"]').fill(code);
 await p.getByRole('button',{name:/^Sign in$/}).first().click();
 await sleep(12000);
 console.log('URL',p.url());
 const t=(await p.evaluate(()=>document.body.innerText)||'').replace(/\n{2,}/g,'\n');
 console.log('DASH',t.slice(0,600).replace(/\n/g,' | '));
 await p.screenshot({path:'/tmp/voidmob-in2.png'});
 await ctx.close();
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
