const{chromium}=require('patchright'),{execSync}=require('child_process');
const E=process.env,W=E.WORK_DIR,sl=ms=>new Promise(r=>setTimeout(r,ms));
const tx=p=>p.evaluate(()=>document.body.innerText.replace(/\n+/g,' | '));
const clk=async(p,ns,t=12000)=>{const e=Date.now()+t;while(Date.now()<e){for(const n of ns){const b=p.getByRole('button',{name:n}).first();if(await b.count().catch(()=>0)&&await b.isVisible().catch(()=>0)){await b.click({force:true}).catch(()=>0);return 1}}await sl(500)}};
const vis=async(p,s)=>{const l=p.locator(s).first();return!!(await l.count().catch(()=>0))&&l.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(e).opacity!='0'}).catch(()=>0)};
const code=async()=>{for(let i=0;i<18;i++){try{const m=execSync(E.READ_CODE_CMD,{encoding:'utf8',timeout:30000}).match(/\b\d{6}\b/);if(m)return m[0]}catch{}await sl(10000)}};
(async()=>{const c=await chromium.launchPersistentContext(E.X_PROFILE,{channel:'chrome',headless:false,viewport:null,args:['--no-sandbox','--lang=en-US','--start-maximized']}),p=c.pages()[0]||await c.newPage();p.setDefaultTimeout(45000);
const stop=async(s,w)=>{await p.screenshot({path:`${W}/${s}.png`}).catch(()=>0);console.log('STOP',s,'::',w,'::',(await tx(p)).slice(0,250));await c.close();process.exit(3)};
await p.goto('https://x.com/i/flow/signup',{waitUntil:'domcontentloaded'});await sl(8000);console.log('STAGE open',p.url());
const em=p.locator('#jf-input-username_or_email, input[name=username_or_email]').first();if(!await em.count())await stop('open','no email field');await em.fill(E.X_EMAIL);if(!await clk(p,[/^Continue$/i]))await stop('email','no Continue');await sl(8000);console.log('STAGE email',p.url());
for(let r=0;r<20;r++){const t=await tx(p);
if(/Confirm you.re a human|Confirm with Face/i.test(t))await stop('face','use a direct IP');
if(/Too many attempts|try again later/i.test(t))await stop('limited','wait 90 minutes');
if(/different method/i.test(t))await stop('refused','egress refused by X');
if(/Enter your phone number/i.test(t))await stop('phone','do not bind a rental number');
if(/Privacy preferences/i.test(t)){console.log('STAGE preferences');await clk(p,[/^Continue$/i,/^Next$/i,/^Finish$/i,/^Done$/i]);await sl(9000);continue}
if(await vis(p,'select')&&await p.locator('select').count()>=3){console.log('STAGE dob');const s=p.locator('select');await s.nth(0).selectOption({label:'January'}).catch(()=>s.nth(0).selectOption({index:1}));await s.nth(1).selectOption({index:14}).catch(()=>0);await s.nth(2).selectOption({label:'1990'}).catch(()=>0);await clk(p,[/^Next$/i,/^Continue$/i]);await sl(8000);continue}
if(await vis(p,'input[name=name]')){console.log('STAGE account');await p.locator('input[name=name]').fill(E.X_NAME);await p.locator('input[name=username]').fill(E.X_HANDLE);if(await vis(p,'input[name=password]'))await p.locator('input[name=password]').fill(E.X_PASSWORD);await clk(p,[/^Continue$/i,/^Sign up$/i]);await sl(8000);if(/taken|not available/i.test(await tx(p)))await stop('username','change X_HANDLE');continue}
if(await vis(p,'input[autocomplete=one-time-code],input[name=verification_code],input[inputmode=numeric]')){console.log('STAGE code');const k=await code();if(!k)await stop('code','no emailed code');const f=p.locator('input[autocomplete=one-time-code],input[name=verification_code],input[inputmode=numeric]').first();await f.fill(k);await p.keyboard.press('Enter');await sl(8000);if(await vis(p,'input[autocomplete=one-time-code]'))await stop('code','rejected; rerun for a fresh email');continue}
if(await vis(p,'input[name=password]')){console.log('STAGE password');await p.locator('input[name=password]').fill(E.X_PASSWORD);await clk(p,[/^Continue$/i,/^Next$/i]);await sl(8000);continue}
if(/For you|Following/i.test(t)){console.log('STAGE home');break}
await stop('unknown',t.slice(0,120))}
await p.goto('https://x.com/home',{waitUntil:'domcontentloaded'});await sl(9000);const t=await tx(p);console.log('RESULT',JSON.stringify({ok:/For you|Following/i.test(t),url:p.url()}));await c.close()})().catch(e=>{console.error('FATAL',e.message.split('\n')[0]);process.exit(1)});
