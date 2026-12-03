// Phone landing page: the sign-in form is on the first screen. Desktop keeps the two-column layout.
import {launch,newPage} from './harness.mjs';
const {browser,BASE,server}=await launch();
let fail=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fail++; };
const P=await newPage(await browser.createBrowserContext(),BASE,{}); const p=P.page;
for(const [w,h] of [[360,700],[390,844]]){
  await p.setViewport({width:w,height:h,isMobile:true,hasTouch:true});
  await p.goto(`${BASE}/`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,700));
  const r=await p.evaluate(()=>{const inp=[...document.querySelectorAll('input[type=email]')].find(x=>x.offsetParent), e=inp.getBoundingClientRect(), b=[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&/^Sign in$/.test(x.textContent.trim())).pop(); const bb=b&&b.getBoundingClientRect(); return {emailBottom:e.bottom,btnBottom:bb?bb.bottom:null,vh:innerHeight,wide:document.documentElement.scrollWidth<=innerWidth};});
  ok(r.emailBottom<r.vh&&r.btnBottom!==null&&r.btnBottom<r.vh,w+'px: email, password and Sign in are on the first screen ('+Math.round(r.btnBottom)+' < '+r.vh+')');
  ok(r.wide,w+'px: no sideways scroll');
}
await p.setViewport({width:1280,height:800});
await p.goto(`${BASE}/`,{waitUntil:'domcontentloaded'}); await new Promise(r=>setTimeout(r,700));
const d=await p.evaluate(()=>{const a=document.querySelector('.intro').getBoundingClientRect(), b=document.querySelector('.auth-side').getBoundingClientRect(); return {introLeft:a.left<b.left,sameRow:Math.abs(a.top-b.top)<5};});
ok(d.introLeft&&d.sameRow,'desktop: intro on the left, sign-in on the right');
await browser.close(); server&&server.close&&server.close(); process.exit(fail?1:0);
