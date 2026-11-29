import test from 'node:test'; import assert from 'node:assert/strict';
import { MOODS, MOOD_IDS, INSTRUMENTS, hz } from '../../assets/js/regulation/moods.js';
import { voiceChord, chordTrack, chordAt } from '../../assets/js/regulation/harmony.js';
import { scoreNote, realizePhrase, euclid, makeRhythm, develop, themeOf, desiredFrom, mod, contourHeight } from '../../assets/js/regulation/counterpoint.js';
import { compose } from '../../assets/js/regulation/compose.js';
import { features } from '../../assets/js/regulation/features.js';
function mk(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = (t + Math.imul(t ^ t >>> 7, 61 | t)) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

test('eight moods, each with every part of its musical behaviour', () => {
  assert.deepEqual([...MOOD_IDS].sort(), ['alert', 'angry', 'anxious', 'calm', 'energized', 'grounded', 'overstim', 'tired']);
  for (const id of MOOD_IDS) { const M = MOODS[id]; assert.ok(M.scale.length && M.chords.length && M.rules && M.phrase && M.rhythm && M.bell && INSTRUMENTS[M.inst], id); assert.ok(INSTRUMENTS.bell); assert.equal(M.chords[0].w >= Math.max(...M.chords.map(c => c.w)), true, id + ' home chord is the most at home'); }
});
test('voice leading: every pitch class is present, voices stay in range, and moves are small', () => {
  const v1 = voiceChord(null, [0, 4, 7], 4, 0, 24), v2 = voiceChord(v1.voicing, [9, 0, 4], 4, 0, 24), v3 = voiceChord(v2.voicing, [2, 7, 9], 4, 0, 24);
  for (const v of [v1, v2, v3]) assert.ok(v.voicing.every(s => s >= 0 && s <= 24));
  assert.deepEqual([...new Set(v2.voicing.map(mod))].sort((a, b) => a - b), [0, 4, 9]);
  assert.ok(v2.cost <= 10 && v3.cost <= 12, 'costs ' + v2.cost + ' ' + v3.cost);
});
test('chord track: starts on the first mood\'s home chord, ends on the target\'s, voices stay in range and glides fit inside the chord', () => {
  for (const [a, b] of [['anxious', 'calm'], ['angry', 'grounded'], ['tired', 'energized']]) {
    const tr = chordTrack(mk(3), a, b), first = tr[0], last = tr[tr.length - 1];
    assert.deepEqual([...new Set(first.pcs)].sort(), [...new Set(MOODS[a].chords[0].pcs)].sort());
    assert.deepEqual([...new Set(last.pcs)].sort(), [...new Set(MOODS[b].chords[0].pcs)].sort());
    for (const c of tr) { assert.ok(c.glide <= c.dur / 2 + 1e-9); assert.equal(c.voicing.length, 4); assert.ok(c.voicing.every(s => s >= -12 && s <= 40)); }
    const costs = tr.slice(1).map(c => c.cost); assert.ok(costs.reduce((x, y) => x + y, 0) / costs.length < 12, 'average travel ' + costs.reduce((x, y) => x + y, 0) / costs.length);
  }
});
test('counterpoint rules: leaps over the limit are forbidden, a leap is followed by a step back, parallel fifths with the bass are penalised', () => {
  const R = MOODS.calm.rules, base = { prev: 55, prevDir: 0, prevLeap: false, run: 0, dir: 0, repeats: 0, pos: 1, len: 4, strong: true, chord: new Set([0, 4, 7]), scale: new Set(MOODS.calm.scale), lo: 24, hi: 72, target: 48, bass: null, bassPrev: null, used: new Map(), last: false, desired: null };
  assert.equal(scoreNote({ ...base, prev: 48 }, 48 + R.maxLeap + 2, R), -Infinity, 'too big a leap');
  const after = { ...base, prev: 52, prevLeap: true, prevDir: 1, strong: false }; assert.ok(scoreNote(after, 50, R) > scoreNote(after, 57, R), 'step back after a leap');
  const par = { ...base, prev: 55, bass: 50, bassPrev: 48, bassMove: 1, strong: false, target: 56 };
  assert.ok(scoreNote(par, 57, R) < scoreNote({ ...par, bassMove: 0 }, 57, R) - 2.5, 'a parallel fifth with the bass costs');
  assert.ok(scoreNote({ ...base, strong: true }, 52, R) > scoreNote({ ...base, strong: true }, 57, R), 'a chord note on a strong beat beats a note off the chord');
  assert.equal(scoreNote(base, 61, R), -Infinity, 'outside the scale');
});
test('endings: calm resolves, anxious hangs on a leading tone, trailing phrases fall', () => {
  const ends = (id, n = 40) => { const M = MOODS[id], out = []; for (let i = 0; i < n; i++) { const sl = Array.from({ length: 4 }, (_, k) => ({ strong: k % 2 === 0, chord: new Set(M.chords[0].pcs.map(mod)), bass: 0, bassPrev: null })); out.push(realizePhrase(mk(i + 1), M, sl, { tries: 6 })); } return out; };
  const calm = ends('calm').map(p => mod(p[3])), anx = ends('anxious').map(p => mod(p[3])), tir = ends('tired');
  assert.ok(calm.filter(x => x === 0 || x === 7).length / calm.length > 0.7, 'calm resolves to tonic or fifth');
  assert.ok(anx.filter(x => x === 11 || x === 1 || x === 2).length / anx.length > 0.6, 'anxious hangs');
  assert.ok(tir.filter(p => p[3] < p[0]).length / tir.length > 0.6, 'tired falls');
});
test('melodies are mostly stepwise in calm and repeat on one note in angry', () => {
  const f = id => features(compose(mk(5), id, id));
  assert.ok(f('calm').meanLeap < 5.5, 'calm leap ' + f('calm').meanLeap);
  assert.ok(f('angry').repeatRate > 0.3, 'angry repeats ' + f('angry').repeatRate);
});
test('euclid spreads k hits over n steps, themes are developed, contour heights are in range', () => {
  for (const [k, n] of [[5, 8], [3, 8], [7, 12]]) { const p = euclid(k, n); assert.equal(p.filter(Boolean).length, k); assert.equal(p.length, n); }
  const rh = makeRhythm(mk(1), MOODS.angry, 6); assert.equal(rh.durs.length, 6);
  const th = themeOf([60, 62, 64, 62], { durs: [1, 1, 1, 1], leads: [0, 0, 0, 0] }), d = develop(mk(2), th, MOODS.calm); assert.ok(d.th.steps.length >= 2 && d.th.durs.length === d.th.steps.length + 1);
  assert.deepEqual(desiredFrom(th, 60), [60, 62, 64, 62]);
  for (const k of ['arch', 'rise', 'fall', 'saw', 'insist', 'flat']) for (let x = 0; x <= 1; x += 0.25) { const h = contourHeight(k, x); assert.ok(h >= 0 && h <= 1); }
});
test('compose is deterministic and keeps every note inside the piece', () => {
  const a = compose(mk(9), 'anxious', 'calm'), b = compose(mk(9), 'anxious', 'calm'); assert.deepEqual(a.notes.slice(0, 40), b.notes.slice(0, 40));
  for (const n of a.notes) { assert.ok(n.t >= 4 && n.t <= 290, 'time ' + n.t); assert.ok(n.freq > 30 && n.freq < 6000, 'freq ' + n.freq); assert.ok(INSTRUMENTS[n.inst], n.inst); }
});
test('Eno: the slow moods are mostly silent, with phrases far apart', () => {
  for (const id of ['calm', 'grounded', 'tired']) { const f = features(compose(mk(4), id, id)); assert.ok(f.melodyPerSec < 0.3, id + ' ' + f.melodyPerSec); assert.ok(f.silence > 0.25, id + ' silence ' + f.silence); }
  assert.ok(features(compose(mk(4), 'overstim', 'overstim')).silence < 0.1, 'overstimulated never rests');
});
test('the bell voice: a clash in anxious and angry, a consonant triad note in calm, and the clash eases to nothing in a transition', () => {
  const clash = (a, b, from, to) => { const f = features(compose(mk(6), a, b), 300, from, to); return f.bellClash; };
  assert.ok(clash('anxious', 'anxious', 0, 300) > 0.9 && clash('angry', 'angry', 0, 300) > 0.9);
  assert.ok(clash('calm', 'calm', 0, 300) < 0.05);
  assert.ok(clash('anxious', 'calm', 0, 100) > 0.9 && clash('anxious', 'calm', 260, 300) < 0.2, 'eases');
  const mid = clash('anxious', 'calm', 150, 220); assert.ok(mid > 0.05 && mid < 0.95, 'in between at mid-journey ' + mid);
});
test('handover: through a journey the harmony and the notes pass through shared pitch classes only at the changeover', () => {
  const sc = compose(mk(8), 'angry', 'calm'), pcsOf = id => new Set([...MOODS[id].scale, ...MOODS[id].chords.flatMap(c => c.pcs)].map(mod)), cur = pcsOf('angry'), tgt = pcsOf('calm');
  for (const n of sc.notes.filter(n => n.layer === 'melody')) { const pc = mod(n.semi); assert.ok(cur.has(pc) || tgt.has(pc), `${pc} at ${n.t}`); if (n.t < 35) assert.ok(cur.has(pc), 'early notes belong to the starting mood'); if (n.t > 280) assert.ok(tgt.has(pc), 'late notes belong to the target'); }
  assert.ok(sc.themes >= 5, 'themes are developed');
});
test('moods are distinct: every pair differs clearly on musical behaviour (not loudness)', () => {
  const keys = ['melodyPerSec', 'meanLeap', 'repeatRate', 'pitchClassEntropy', 'meanRegister', 'silence', 'chordsPerMin', 'bellClash', 'cloudShare', 'ostinatoShare', 'descent', 'minorShare', 'meanNoteSecs'];
  const F = {}; for (const id of MOOD_IDS) F[id] = features(compose(mk(21), id, id));
  const rng = {}; for (const k of keys) { const v = MOOD_IDS.map(i => F[i][k]); rng[k] = (Math.max(...v) - Math.min(...v)) || 1; }
  const dist = (a, b) => Math.sqrt(keys.reduce((s, k) => s + ((F[a][k] - F[b][k]) / rng[k]) ** 2, 0));
  let worst = [9, '']; for (let i = 0; i < MOOD_IDS.length; i++) for (let j = i + 1; j < MOOD_IDS.length; j++) { const d = dist(MOOD_IDS[i], MOOD_IDS[j]); if (d < worst[0]) worst = [d, MOOD_IDS[i] + '/' + MOOD_IDS[j]]; }
  console.log('# closest pair', worst[1], worst[0].toFixed(2)); console.log('# ' + MOOD_IDS.map(i => i + ' ' + F[i].melodyPerSec.toFixed(2) + '/s leap ' + F[i].meanLeap.toFixed(1) + ' reg ' + F[i].meanRegister.toFixed(0)).join(' | '));
  assert.ok(worst[0] > 0.6, 'closest pair ' + worst[1] + ' ' + worst[0].toFixed(2));
});
