// Hands-on lessons: chop a sound (cut, arrange, loop) and rhythm/melody. Goals tick as the person does the things. Sound itself is not checked here.
import {launch,newPage} from './harness.mjs';
const {browser,BASE,server}=await launch();
let fail=0; const ok=(c,m)=>{ console.log((c?'PASS ':'FAIL ')+m); if(!c) fail++; };
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const P=await newPage(await browser.createBrowserContext(),BASE,{}); const p=P.page; const errs=[]; p.on('pageerror',e=>errs.push(e.message));
await p.setViewport({width:390,height:844,isMobile:true,hasTouch:true});
const gotIt=async()=>{ await p.evaluate(()=>[...document.querySelectorAll('#silHeadphoneNotice button')].forEach(b=>b.click())); await sleep(150); };
const tap=sel=>p.evaluate(s=>{const e=document.querySelector(s); if(!e) throw new Error('no '+s); e.click();},sel);
const goals=()=>p.$$eval('.xp-goal.done',a=>a.map(x=>x.dataset.goal));
const toStep=async n=>{ for(let i=0;i<n;i++){ await p.evaluate(()=>[...document.querySelectorAll('button')].find(b=>/^(Next|Continue|Done with this step)/i.test(b.textContent.trim()))?.click()); await sleep(250);} };

// ── chop ──
await p.goto(`${BASE}/experiments/#/ch2-cut-a-sound`,{waitUntil:'domcontentloaded'}); await p.waitForSelector('#xpBegin',{timeout:15000});
await p.click('#xpBegin'); await sleep(500); await gotIt();
ok(await p.$('#xpChopDemo')!==null,'the chop tool is on the first step');
ok((await p.$$('.xp-goal')).length===4,'four goals are listed');
await tap('#xpChopDemo'); await sleep(300);
ok(await p.$eval('.xp-wave',c=>!c.hidden&&c.width>100),'the waveform is drawn');
await p.$eval('.xp-wave',c=>c.scrollIntoView({block:'center'})); await sleep(200);
const box=await p.$eval('.xp-wave',c=>{const r=c.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};});
for(const f of [0.25,0.5,0.75]){ await p.mouse.click(box.x+box.w*f,box.y+box.h/2); await sleep(80); }
let pads=await p.$$('.xp-pad'); ok(pads.length===4,'three cuts make four slices ('+pads.length+')');
ok((await goals()).includes('cut'),'goal: cut ticks');
for(const i of [0,1,2]){ await p.evaluate(i=>document.querySelectorAll('.xp-pad')[i].click(),i); await sleep(80); }
ok((await goals()).includes('hear'),'goal: hear ticks after three slices');
// a plain order does not count, a new one does
const setStep=async(i,v)=>p.select(`.xp-chop-step[data-step="${i}"]`,String(v));
for(const [i,v] of [[0,0],[1,1],[2,2],[3,3]]) await setStep(i,v);
ok(!(await goals()).includes('arrange'),'the original order does not count');
for(const [i,v] of [[0,3],[1,1],[2,0],[3,2]]) await setStep(i,v);
ok((await goals()).includes('arrange'),'goal: arrange ticks for a new order');
const st=await p.$eval('.xp-chop',r=>r.__state());
ok(st.seq.slice(0,4).join()==='3,1,0,2'&&st.cuts.length===3,'the tool holds the arrangement');
ok(await p.$eval('.xp-chop',r=>!!r.__clip()),'there is a loop to keep as a seed');
await tap('#xpChopPlay'); await sleep(500);
ok(await p.$eval('#xpChopPlay',b=>b.textContent==='Stop'),'the loop plays');
await tap('#xpChopPlay');
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no sideways scroll on a phone');
// too-close cuts and the cap are ignored
await p.$eval('.xp-wave',c=>c.scrollIntoView({block:'center'})); await tap('#xpChopClear'); await sleep(80); await p.$eval('.xp-wave',c=>c.scrollIntoView({block:'center'})); await sleep(150);
await p.mouse.click(box.x+box.w*0.5,box.y+30); await p.mouse.click(box.x+box.w*0.5+2,box.y+30); await sleep(80);
ok((await p.$$('.xp-pad')).length===2,'two cuts on top of each other make one cut');

// ── rhythm first ──
await p.goto(`${BASE}/experiments/#/ch5-same-rhythm`); await p.waitForSelector('#xpBegin',{timeout:15000}); await p.click('#xpBegin'); await sleep(500); await gotIt();
ok((await p.$$('.xp-rm-grid .xp-ls')).length===16,'a 16-step grid');
await tap('[data-rhythm="euclid5"]'); await sleep(100);
ok((await goals()).includes('rhythm'),'goal: rhythm ticks with a pattern of five hits');
for(const d of [0,2,3,1,4]){ await tap(`.xp-note[data-degree="${d}"]`); await sleep(40); }
ok((await goals()).includes('melody'),'goal: melody ticks (five notes, five different)');
await tap('#xpRmPlay'); await sleep(400);
ok((await goals()).includes('play'),'goal: play ticks');
await tap('[data-rhythm="syncopated"]'); await sleep(700);
ok((await goals()).includes('move'),'goal: move ticks when only the rhythm changed');
await tap('#xpRmPlay');
const t=await p.$eval('.xp-rm',r=>r.__text()); ok(/Rhythm:/.test(t)&&/Notes: C E G D A/.test(t),'the keepable text names the rhythm and notes: '+t.split('\n')[1]);

// ── melody first ──
await p.goto(`${BASE}/experiments/#/ch5-same-notes`); await p.waitForSelector('#xpBegin',{timeout:15000}); await p.click('#xpBegin'); await sleep(500); await gotIt();
for(const d of [0,1,2,3,4,2]){ await tap(`.xp-note[data-degree="${d}"]`); await sleep(40); }
ok((await goals()).includes('melody'),'goal: melody ticks');
await tap('#xpRmPlay'); await sleep(400);
for(const r of ['long-short','syncopated']){ await tap(`[data-rhythm="${r}"]`); await sleep(700); }
const g=await goals(); ok(g.includes('move')&&g.includes('move2'),'two rhythm changes tick both goals ('+g.join()+')');
await tap('#xpRmPlay');
ok(errs.length===0,'no page errors '+errs.join('|'));
await p.screenshot({path:'/tmp/rm.png'});
await browser.close(); server&&server.close&&server.close(); process.exit(fail?1:0);
