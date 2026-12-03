// Phone home puts the tools first (Calm, Listen, Create, You all on the first screen, check-in below); the bell's panel stays on screen on every page.
import {launch,newPage} from './harness.mjs';
import cp from 'child_process';
const {browser,BASE,server}=await launch();
let fail=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fail++; };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P=await newPage(await browser.createBrowserContext(),BASE,{tables:{my_therapists:[],messages:[]}}); const page=P.page;
for(const [w,h] of [[360,740],[390,844]]){
  await page.setViewport({width:w,height:h,deviceScaleFactor:1,isMobile:true,hasTouch:true});
  await page.goto(`${BASE}/dashboard/`,{waitUntil:'domcontentloaded'}); await page.waitForSelector('.sil-tabs',{timeout:20000}); await sleep(600);
  const m=await page.evaluate(()=>{ const tab=document.querySelector('.sil-tabs').getBoundingClientRect().top, hs=[...document.querySelectorAll('#mBrowse .m-h')].map(e=>({t:e.textContent,b:e.getBoundingClientRect().bottom})), last=[...document.querySelectorAll('#mBrowse .m-grid')].pop().getBoundingClientRect().bottom, hero=document.getElementById('checkinHero'), grid=document.getElementById('mobileHome').getBoundingClientRect();
    const vis=[...document.querySelectorAll('.page-header,#checkinHero,#todayPath')].filter(e=>e.getClientRects().length); const after=vis.length>0&&vis.every(e=>e.getBoundingClientRect().top>=grid.bottom-1);
    return {tab,hs:hs.map(x=>x.t).join(),last,after,wide:document.documentElement.scrollWidth<=innerWidth}; });
  ok(m.hs.toLowerCase().includes('calm')&&m.hs.toLowerCase().includes('listen')&&m.hs.toLowerCase().includes('create')&&m.hs.toLowerCase().includes('you'),w+'px: four groups present');
  ok(m.last<=m.tab,w+'px: all four groups end above the tab bar ('+Math.round(m.last)+' <= '+Math.round(m.tab)+')');
  ok(m.after,w+'px: greeting, check-in and today sit below the tools');
  ok(m.wide,w+'px: no sideways scroll');
}
// the bell panel fits on screen on every page that has the header
const pages=cp.execSync("grep -rl 'sil-header' --include=*.html . | grep -v node_modules | grep -v android-app | grep -v '^./docs' | sort",{cwd:new URL('../..',import.meta.url).pathname}).toString().trim().split('\n').map(f=>f.replace(/^\./,'').replace(/index\.html$/,''));
await page.setViewport({width:360,height:740});
let bad=[];
for(const u of pages){
  await page.goto(BASE+u,{waitUntil:'domcontentloaded'}); await sleep(350);
  const r=await page.evaluate(async()=>{ const m=await import('/assets/js/notifications.js'); const w=m.renderBell([{id:'a',href:'/messages/',text:'New message from your therapist'}]); if(!w) return null; w.querySelector('button').click(); const p=w.querySelector('.sil-bell__panel').getBoundingClientRect(); return [p.left,p.right]; });
  if(!r||r[0]<0||r[1]>360) bad.push(u+' '+JSON.stringify(r));
}
ok(bad.length===0,'bell panel inside the screen on '+pages.length+' pages '+bad.join(' '));
await browser.close(); server&&server.close&&server.close(); process.exit(fail?1:0);
