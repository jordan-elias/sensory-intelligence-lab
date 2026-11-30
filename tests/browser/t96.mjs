// Get-the-app page: phone width, Android button goes to the GitHub release file, iPhone steps, links from the login page.
import {launch,newPage} from './harness.mjs';
const {browser,BASE,server}=await launch({});
let fail=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fail++; };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P=await newPage(await browser.createBrowserContext(),BASE,{}); const p=P.page; const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:360,height:740});
await p.goto(`${BASE}/app/`,{waitUntil:'domcontentloaded'}); await sleep(600);
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll at 360px');
ok((await p.$eval('#ios',e=>e.textContent)).includes('Add to Home Screen'),'iPhone steps are there');
ok(await p.$eval('#apkBtn',b=>b.href==='https://github.com/jordan-elias/sensory-intelligence-lab/releases/latest/download/sil-android.apk'),'Android button points at the latest release file');
ok((await p.$eval('#android',e=>e.textContent)).includes('hosted on GitHub'),'says the file is hosted on GitHub');
await p.screenshot({path:process.env.SHOT||'/tmp/app.png'});
await p.goto(`${BASE}/`,{waitUntil:'domcontentloaded'}); await sleep(800);
ok(await p.$$eval('a[href="/app/"]',a=>a.length)>=2,'login page links to the app page (promo + footer)');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'login page: no sideways scroll');
ok(errs.length===0,'no page errors '+errs.join('|'));
await browser.close(); server&&server.close&&server.close(); process.exit(fail?1:0);
