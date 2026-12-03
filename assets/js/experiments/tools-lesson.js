/**
 * /assets/js/experiments/tools-lesson.js
 * Two hands-on lesson tools. Each shows a short list of goals that tick off as you do them, so a sitting has a clear aim.
 *   chopperTool          cut a sound into slices on its waveform, then play the slices in a new order as a loop
 *   rhythmMelodyTool     build a melody on a rhythm, then keep the notes and change the rhythm
 * Sound you load stays in this page. The built-in sound is made here from oscillators and noise.
 */
import { el, audioCtx } from './tools.js';
import { playNote } from './synth.js';
import * as L from './lesson-core.js';

/** The checklist at the top of a lesson tool. tick(id) marks a goal and says so for screen readers. */
function goalBox(goals) {
  const live = el('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const items = new Map(goals.list.map(g => [g.id, el('li', { class: 'xp-goal', 'data-goal': g.id }, el('span', { class: 'xp-goal-box', 'aria-hidden': 'true' }), el('span', {}, g.text))]));
  const box = el('div', { class: 'xp-goals' }, el('p', { class: 'xp-k' }, 'Your goals'), el('ul', {}, [...items.values()]), live);
  const tick = id => {
    if (!goals.mark(id)) return;
    const li = items.get(id); li.classList.add('done'); li.querySelector('.xp-goal-box').textContent = '✓';
    live.textContent = 'Goal done: ' + goals.list.find(g => g.id === id).text + (goals.all() ? ' All goals done.' : '');
  };
  return { box, tick };
}

const freq = pc => 261.63 * Math.pow(2, pc / 12);

/* ───────────── chop a sound ───────────── */
export const CHOP_GOALS = [
  { id: 'cut', text: 'Cut the sound into at least 4 slices.' },
  { id: 'hear', text: 'Tap at least 3 different slices to hear them.' },
  { id: 'arrange', text: 'Fill at least 4 steps with slices in a new order, using at least 3 different slices.' },
  { id: 'loop', text: 'Play your loop all the way round twice.' },
];
export function chopperTool(cfg = {}) {
  const goals = L.makeGoals(cfg.goals || CHOP_GOALS), gb = goalBox(goals);
  const st = { data: null, sr: 44100, cuts: [], seq: Array(8).fill(null), bpm: 90, heard: new Set(), src: null, loopSrc: null, loopStart: 0, raf: 0 };
  const root = el('div', { class: 'xp-tool xp-chop' });
  const msg = el('p', { class: 'xp-hint', role: 'status', 'aria-live': 'polite' }, 'Start with the built-in sound, or load a sound of your own. The sound stays in this page.');
  const file = el('input', { type: 'file', accept: 'audio/*', class: 'xp-file', 'aria-label': 'Load a sound of your own' });
  const demo = el('button', { type: 'button', class: 'xp-btn', id: 'xpChopDemo' }, 'Use the built-in sound');
  const canvas = el('canvas', { class: 'xp-wave', height: 120, role: 'img', 'aria-label': 'The sound as a waveform. Tap it to cut.', hidden: true });
  const undo = el('button', { type: 'button', class: 'xp-btn xp-btn--alt', id: 'xpChopUndo' }, 'Undo last cut');
  const clear = el('button', { type: 'button', class: 'xp-btn xp-btn--alt', id: 'xpChopClear' }, 'Clear cuts');
  const edit = el('div', { class: 'xp-row', hidden: true }, undo, clear);
  const pads = el('div', { class: 'xp-pads', id: 'xpChopPads' });
  const steps = el('div', { class: 'xp-chop-steps', id: 'xpChopSteps' });
  const play = el('button', { type: 'button', class: 'xp-btn', id: 'xpChopPlay' }, 'Play loop');
  const tempo = el('input', { type: 'range', min: 60, max: 140, value: st.bpm, 'aria-label': 'Tempo', oninput: e => { st.bpm = +e.target.value; if (st.loopSrc) startLoop(); } });
  const arr = el('div', { hidden: true }, el('p', { class: 'xp-k' }, 'Your loop: 8 steps'), steps, el('div', { class: 'xp-row' }, play, el('label', {}, 'Tempo ', tempo)));
  const slices = () => L.slicesOf(st.cuts, st.data.length / st.sr);
  const stepSec = () => 60 / st.bpm;

  const draw = () => {
    if (!st.data) return;
    const w = canvas.clientWidth || 320, dpr = window.devicePixelRatio || 1; canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(120 * dpr);
    const g = canvas.getContext('2d'); g.scale(dpr, dpr);
    const cs = getComputedStyle(root), ink = cs.getPropertyValue('--accent').trim() || '#2a5c45', line = cs.getPropertyValue('--text').trim() || '#1a1a1a';
    g.clearRect(0, 0, w, 120); const pk = L.peaksOf(st.data, Math.floor(w)); g.fillStyle = ink;
    for (let x = 0; x < pk.length; x++) { const h = Math.max(1, pk[x] * 56); g.fillRect(x, 60 - h, 1, h * 2); }
    const dur = st.data.length / st.sr; g.strokeStyle = line; g.lineWidth = 2; g.fillStyle = line; g.font = '600 11px system-ui';
    st.cuts.forEach(c => { const x = Math.round(c / dur * w); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 120); g.stroke(); });
    slices().forEach((s, i) => g.fillText(String(i + 1), Math.round(s.start / dur * w) + 4, 12));
  };
  const drawPads = () => {
    pads.replaceChildren(...slices().map((s, i) => el('button', { type: 'button', class: 'xp-pad xp-pad--' + (i % 6), 'aria-label': `Slice ${i + 1}, ${(s.end - s.start).toFixed(1)} seconds`, onclick: () => hear(i) }, String(i + 1))));
    steps.replaceChildren(...st.seq.map((v, i) => el('select', { class: 'xp-chop-step', 'aria-label': `Step ${i + 1}`, 'data-step': i, onchange: e => { const x = e.target.value; st.seq[i] = x === '' ? null : +x; arranged(); } },
      el('option', { value: '' }, '–'), ...slices().map((_, k) => el('option', { value: k, selected: v === k }, String(k + 1))))));
  };
  const sliceBuffer = (s, ctx) => { const a = Math.floor(s.start * st.sr), b = Math.floor(s.end * st.sr), buf = ctx.createBuffer(1, b - a, st.sr), d = buf.getChannelData(0), f = Math.floor(st.sr * 0.005); for (let i = 0; i < b - a; i++) d[i] = st.data[a + i] * Math.min(1, i / f, (b - a - 1 - i) / f); return buf; };
  const stopSrc = () => { try { st.src && st.src.stop(); } catch { /* ended */ } st.src = null; };
  const hear = i => {
    const ctx = audioCtx(); stopSrc(); const s = ctx.createBufferSource(); s.buffer = sliceBuffer(slices()[i], ctx); s.connect(ctx.destination); s.start(); st.src = s;
    st.heard.add(i); if (st.heard.size >= 3) gb.tick('hear');
  };
  const arranged = () => { stopLoopIfEmpty(); if (L.arrangementOk(st.seq, slices().length)) gb.tick('arrange'); if (st.loopSrc) startLoop(); };
  const loopData = () => L.renderArrangement(st.data, st.sr, st.seq, slices(), stepSec());
  const stopLoop = () => { try { st.loopSrc && st.loopSrc.stop(); } catch { /* ended */ } st.loopSrc = null; cancelAnimationFrame(st.raf); play.textContent = 'Play loop'; steps.querySelectorAll('.now').forEach(n => n.classList.remove('now')); };
  const stopLoopIfEmpty = () => { if (st.loopSrc && !st.seq.some(v => v != null)) stopLoop(); };
  const startLoop = () => {
    const ctx = audioCtx(), d = loopData(); if (!d.some(v => v !== 0)) { msg.textContent = 'Put a slice number in at least one step first.'; return; }
    try { st.loopSrc && st.loopSrc.stop(); } catch { /* ended */ }
    const buf = ctx.createBuffer(1, d.length, st.sr); buf.copyToChannel(d, 0); const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(ctx.destination); s.start(); st.loopSrc = s; st.loopStart = ctx.currentTime; play.textContent = 'Stop';
    const dur = d.length / st.sr, tick = () => {
      if (!st.loopSrc) return; const t = ctx.currentTime - st.loopStart, k = Math.floor((t % dur) / stepSec());
      steps.querySelectorAll('select').forEach((n, i) => n.classList.toggle('now', i === k));
      if (t >= dur * 2 && L.arrangementOk(st.seq, slices().length)) gb.tick('loop');
      st.raf = requestAnimationFrame(tick);
    }; tick();
  };
  play.onclick = () => (st.loopSrc ? stopLoop() : startLoop());
  const changed = () => {
    const n = slices().length; st.seq = st.seq.map(v => (v != null && v >= n ? null : v));
    if (n >= 4) gb.tick('cut'); draw(); drawPads(); edit.hidden = false; arr.hidden = n < 2;
    msg.textContent = n < 4 ? `${n} slice${n === 1 ? '' : 's'} so far. Tap the waveform where one sound ends and the next begins.` : `${n} slices. Tap a numbered pad to hear it, then fill the steps below.`;
  };
  const load = (data, sr, note) => { stopLoop(); stopSrc(); Object.assign(st, { data, sr, cuts: [], seq: Array(8).fill(null), heard: new Set() }); canvas.hidden = false; changed(); msg.textContent = note + ' Tap the waveform where one sound ends and the next begins.'; };
  demo.onclick = () => load(L.demoSound(st.sr), st.sr, 'The built-in sound: a low pluck, a hiss, a rising tone, then a bell.');
  file.onchange = async () => {
    const f = file.files && file.files[0]; if (!f) return;
    try { const b = await audioCtx().decodeAudioData(await f.arrayBuffer()), d = new Float32Array(b.length), ch = b.numberOfChannels; for (let c = 0; c < ch; c++) { const x = b.getChannelData(c); for (let i = 0; i < b.length; i++) d[i] += x[i] / ch; } load(d, b.sampleRate, `${f.name}: ${(b.length / b.sampleRate).toFixed(1)} seconds.`); }
    catch { msg.textContent = 'That file could not be read as audio.'; }
  };
  const cutAt = ev => { if (!st.data) return; const r = canvas.getBoundingClientRect(), t = ((ev.clientX - r.left) / r.width) * (st.data.length / st.sr), next = L.addCut(st.cuts, t, st.data.length / st.sr); if (next !== st.cuts) { st.cuts = next; changed(); } };
  canvas.addEventListener('click', cutAt);
  undo.onclick = () => { st.cuts = st.cuts.slice(0, -1); changed(); };
  clear.onclick = () => { st.cuts = []; st.seq = Array(8).fill(null); stopLoop(); changed(); };
  root.__clip = () => { if (!st.data || !st.seq.some(v => v != null)) return null; return { data: loopData(), sr: st.sr }; };
  root.__state = () => ({ cuts: [...st.cuts], seq: [...st.seq], goals: [...goals.list.filter(g => goals.has(g.id)).map(g => g.id)] });
  if (window.ResizeObserver) new ResizeObserver(() => draw()).observe(canvas);
  root.append(gb.box, el('div', { class: 'xp-row' }, demo, file), msg, canvas, edit, el('p', { class: 'xp-k' }, 'Slices'), pads, arr);
  return root;
}

/* ───────────── rhythm and melody ───────────── */
export const RM_GOALS = [
  { id: 'rhythm', text: 'Make a rhythm with at least 5 hits.' },
  { id: 'melody', text: 'Give it a melody: at least 5 notes, at least 3 different ones.' },
  { id: 'play', text: 'Play it all the way round.' },
  { id: 'move', text: 'Keep the same notes, change only the rhythm, and play it again.' },
];
export const MR_GOALS = [
  { id: 'melody', text: 'Build a melody: at least 5 notes, at least 3 different ones.' },
  { id: 'rhythm', text: 'Choose a rhythm for it, with at least 5 hits, and play it.' },
  { id: 'move', text: 'Keep the notes, change only the rhythm, and play it again.' },
  { id: 'move2', text: 'Do that once more, with a third rhythm.' },
];
export function rhythmMelodyTool(cfg = {}) {
  const goals = L.makeGoals(cfg.goals || (cfg.mode === 'melody' ? MR_GOALS : RM_GOALS)), gb = goalBox(goals);
  const st = { on: cfg.mode === 'melody' ? [...L.RHYTHMS[0].on] : Array(L.STEPS).fill(false), pitches: cfg.pitches || [], bpm: 100, loop: null, timer: 0, last: null, moves: 0, rhythms: new Set() };
  const root = el('div', { class: 'xp-tool xp-rm' });
  const msg = el('p', { class: 'xp-hint', role: 'status', 'aria-live': 'polite' });
  const grid = el('div', { class: 'xp-rm-grid', id: 'xpRmGrid' });
  const presets = el('div', { class: 'xp-row', id: 'xpRmPresets' });
  const chips = el('div', { class: 'xp-chips2', id: 'xpRmNotes', 'aria-live': 'polite' });
  const keys = el('div', { class: 'xp-row', role: 'group', 'aria-label': 'Add a note' });
  const play = el('button', { type: 'button', class: 'xp-btn', id: 'xpRmPlay' }, 'Play');
  const tempo = el('input', { type: 'range', min: 60, max: 160, value: st.bpm, 'aria-label': 'Tempo', oninput: e => { st.bpm = +e.target.value; if (st.loop) restart(); } });
  const stepSec = () => 60 / st.bpm / 4;

  const status = () => {
    const h = L.hitCount(st.on); msg.textContent = `${h} hit${h === 1 ? '' : 's'} in the rhythm, ${st.pitches.length} note${st.pitches.length === 1 ? '' : 's'} in the melody.` + (h && st.pitches.length && h !== st.pitches.length ? ` The ${h > st.pitches.length ? 'notes repeat' : 'last notes wait'} to fit.` : '');
  };
  const check = () => { if (L.rhythmOk(st.on) && cfg.mode !== 'melody') gb.tick('rhythm'); if (L.melodyOk(st.pitches)) gb.tick('melody'); };
  const draw = () => {
    const mel = L.melodyOnHits(st.on, st.pitches);
    grid.replaceChildren(...st.on.map((v, i) => el('button', { type: 'button', class: 'xp-ls' + (v ? ' on' : '') + (i % 4 === 0 ? ' bar' : '') + (st.loop && st.now === i ? ' now' : ''), 'aria-pressed': String(!!v), 'aria-label': `Step ${i + 1}${mel[i] != null ? ', ' + L.DEGREE_NAMES[mel[i]] : ''}`, onclick: () => { st.on[i] = !v; edited(); } }, mel[i] != null ? L.DEGREE_NAMES[mel[i]] : '')));
    chips.replaceChildren(...(st.pitches.length ? st.pitches.map((p, i) => el('span', { class: 'xp-chip2' }, L.DEGREE_NAMES[p])) : [el('span', { class: 'xp-hint' }, 'No notes yet. Tap a note below.')]));
    status();
  };
  const edited = () => { check(); draw(); if (st.loop) restart(); };
  L.RHYTHMS.forEach(r => presets.append(el('button', { type: 'button', class: 'xp-btn xp-btn--alt', 'data-rhythm': r.id, onclick: () => { st.on = [...r.on]; edited(); } }, r.label)));
  presets.append(el('button', { type: 'button', class: 'xp-btn xp-btn--alt', id: 'xpRmClear', onclick: () => { st.on = Array(L.STEPS).fill(false); edited(); } }, 'Clear'));
  L.DEGREE_NAMES.forEach((n, d) => keys.append(el('button', { type: 'button', class: 'xp-btn xp-btn--alt xp-note', 'data-degree': d, onclick: () => { if (st.pitches.length < 12) { st.pitches = [...st.pitches, d]; sound(d); edited(); } } }, n)));
  keys.append(el('button', { type: 'button', class: 'xp-btn xp-btn--alt', id: 'xpRmBack', onclick: () => { st.pitches = st.pitches.slice(0, -1); edited(); } }, 'Undo note'),
    el('button', { type: 'button', class: 'xp-btn xp-btn--alt', id: 'xpRmFill', onclick: () => { const h = Math.max(L.hitCount(st.on), 5), pool = L.DEGREES.map((_, i) => i); let a = (Date.now() & 0xffff) || 1; const r = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; st.pitches = Array.from({ length: Math.min(h, 12) }, () => pool[Math.floor(r() * pool.length)]); edited(); } }, 'Roll notes for the hits'));
  const sound = d => { const ctx = audioCtx(); playNote(ctx, ctx.destination, 'soft', freq(L.DEGREES[d]), ctx.currentTime + 0.01, 0.35); };

  const schedule = (ctx, t0) => { for (const e of L.noteEvents(st.on, st.pitches, stepSec())) playNote(ctx, ctx.destination, 'soft', freq(L.DEGREES[e.degree]), t0 + e.at, Math.max(0.12, stepSec() * 1.6)); };
  const stop = () => { clearTimeout(st.timer); st.loop = null; st.now = -1; play.textContent = 'Play'; draw(); };
  const noteMove = () => {
    // Called when a pass starts: did the person keep the notes and change only the rhythm since the last pass?
    const cur = { on: [...st.on], pitches: [...st.pitches] };
    if (L.melodyOk(st.pitches) && L.rhythmOk(st.on)) {
      gb.tick('play'); if (cfg.mode === 'melody') gb.tick('rhythm');
      if (st.last && st.last.pitches.join() === cur.pitches.join() && !L.sameOnsets(st.last.on, cur.on)) {
        const key = cur.on.map(v => +v).join(''); if (!st.rhythms.has(key)) { st.rhythms.add(key); st.moves++; gb.tick('move'); if (st.moves >= 2) gb.tick('move2'); }
      }
      st.last = cur;
    }
  };
  const loop = () => {
    const ctx = audioCtx(), t0 = ctx.currentTime + 0.06, sd = stepSec(); noteMove(); schedule(ctx, t0);
    for (let i = 0; i < L.STEPS; i++) setTimeout(() => { if (st.loop) { st.now = i; draw(); } }, (t0 - ctx.currentTime + i * sd) * 1000);
    st.timer = setTimeout(() => { if (st.loop) loop(); }, (t0 - ctx.currentTime + L.STEPS * sd) * 1000);
  };
  const start = () => { if (!L.hitCount(st.on) || !st.pitches.length) { msg.textContent = 'You need at least one hit in the rhythm and one note first.'; return; } st.loop = true; play.textContent = 'Stop'; loop(); };
  const restart = () => { clearTimeout(st.timer); if (L.hitCount(st.on) && st.pitches.length) { st.loop = true; loop(); } else stop(); };
  play.onclick = () => (st.loop ? stop() : start());
  root.__text = () => (L.hitCount(st.on) && st.pitches.length ? L.describe(st.on, st.pitches) : null);
  root.__state = () => ({ on: [...st.on], pitches: [...st.pitches], goals: goals.list.filter(g => goals.has(g.id)).map(g => g.id) });
  root.append(gb.box, el('div', { class: 'xp-row' }, play, el('label', {}, 'Tempo ', tempo)), msg, el('p', { class: 'xp-k' }, 'Rhythm: tap steps, or choose a pattern'), grid, presets, el('p', { class: 'xp-k' }, 'Melody, in order'), chips, keys);
  draw();
  return root;
}
