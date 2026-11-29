/**
 * /assets/js/regulation/compose.js
 * Puts the rules together into a five-minute score for one journey from a starting mood to a target mood. Pure and seeded.
 *
 *  - Chords (harmony.js) move by the smallest voice change and follow the mood's chord set.
 *  - A few melodic agents (Riley) advance through a shared bank of themes, never more than two themes apart. A theme is a set of
 *    intervals; each time it is played it is rebuilt by the counterpoint rules (counterpoint.js) against the chord that is sounding then.
 *    Themes are developed from each other (sequence, inversion, fragment...). When the mood changes, the interval shapes carry over
 *    while rhythm, rules, instrument and chords change, so the music hands over instead of switching.
 *  - A bell voice (Pärt) follows each melody note on a note of the chord. In anxious and angry moods the same rule is inverted:
 *    the bell sits a semitone away from the chord note, and in a transition that offset eases to nothing.
 *  - Process layers: Euclidean ostinato (angry, energized) and Xenakis-style clouds (anxious, overstimulated).
 *  - Eno: after each phrase the agent is silent for at least the mood's multiple of the phrase length (calm, tired, grounded).
 * Nothing in here claims an effect on the body.
 */
import { MOODS, hz } from './moods.js';
import { cuesAt, win, lerp, WINDOWS, pulseBeats } from './cues.js';
import { chordTrack, chordAt } from './harmony.js';
import { realizePhrase, makeRhythm, themeOf, develop, desiredFrom, euclid, mod } from './counterpoint.js';

const gauss = rng => (rng() + rng() + rng() - 1.5) / 1.5;
const ri = (rng, [a, b]) => a + Math.floor(rng() * (b - a + 1));
const OSTINATO = { angry: { k: 5, n: 8, pitches: [0, 0, 1, 0, 7], base: 12, amp: 1.1 }, energized: { k: 7, n: 12, pitches: null, base: 24, amp: 0.8 } };

export function compose(rng, cur, tgt, dur = 300, { fadeIn = 4, fadeOut = 10 } = {}) {
  const A = MOODS[cur], B = MOODS[tgt], end = dur - fadeOut - 0.5;
  const beats = pulseBeats(rng, cur, tgt, dur, { start: fadeIn, end: fadeOut });
  const chords = chordTrack(rng, cur, tgt, dur, { fadeIn, fadeOut });
  const mw = t => win(t / dur, WINDOWS.harm[0], WINDOWS.harm[1]);
  const moodAt = t => (rng() < mw(t) ? tgt : cur);
  const beatT = x => { x = Math.max(0, x); const i = Math.floor(x), f = x - i; if (i + 1 >= beats.length) { const l = beats.length - 1, iv = beats[l] - beats[l - 1]; return beats[l] + (x - l) * iv; } return beats[i] + f * (beats[i + 1] - beats[i]); };
  const beatIv = x => { const i = Math.min(beats.length - 2, Math.max(0, Math.floor(x))); return beats[i + 1] - beats[i]; };
  const instAt = (t, a, b) => (rng() < win(t / dur, 0.35, 0.65) ? b : a);
  const notes = [], bank = [];
  const bassOf = c => c.voicing[0];

  // ---- melodic agents ----
  const nAt = t => Math.round(lerp(A.agents, B.agents, win(t / dur, WINDOWS.dyn[0], WINDOWS.dyn[1])));
  const agents = [0, 1, 2].map(a => ({ a, bi: 4 + a * 3 + rng() * 2, k: 0, last: null, flip: a % 2 }));
  let guard = 0;
  while (guard++ < 4000) {
    const ag = agents.reduce((m, x) => (x.bi < m.bi ? x : m), agents[0]);
    if (ag.bi >= beats.length - 2) break;
    const t0 = beatT(ag.bi);
    if (t0 > end - 2) break;
    if (ag.a >= nAt(t0)) { ag.bi += 2; continue; }
    const id = moodAt(t0), M = MOODS[id], p = t0 / dur;
    const minK = Math.min(...agents.filter(x => x.a < nAt(t0)).map(x => x.k));
    // theme: the next one in the bank, developed from the last if the bank has not got that far (Riley: at most two apart)
    let entry;
    if (!bank.length) {
      const n0 = ri(rng, M.phrase.len), rh0 = makeRhythm(rng, M, n0);
      const slots0 = rh0.durs.map(() => ({ strong: true, chord: new Set(chordAt(chords, t0).pcs.map(mod)), bass: bassOf(chordAt(chords, t0)), bassPrev: null }));
      const ns0 = realizePhrase(rng, M, slots0, { prevNote: null, tries: 8 });
      bank.push({ th: themeOf(ns0, rh0), shift: 0 });
    }
    ag.k = Math.min(ag.k + (rng() < 0.65 ? 1 : 0), minK + 2, bank.length);
    if (ag.k >= bank.length) { const d = develop(rng, bank[bank.length - 1].th, M); bank.push({ th: d.th, shift: d.shift }); }
    entry = bank[Math.min(ag.k, bank.length - 1)];
    // the notes of this phrase, rebuilt in the current mood
    const n = Math.max(2, Math.min(9, entry.th.steps.length + 1)), rh = makeRhythm(rng, M, n);
    const pos = []; let x = ag.bi, total = 0;
    for (let i = 0; i < n; i++) { x += rh.leads[i]; pos.push(x); x += rh.durs[i]; }
    total = x - ag.bi;
    const slots = pos.map((bx, i) => {
      const t = beatT(bx), c = chordAt(chords, t), ci = chords.indexOf(c), prevC = ci > 0 ? chords[ci - 1] : null;
      const bassMove = prevC ? Math.sign(bassOf(c) - bassOf(prevC)) : 0;
      return { strong: Math.abs(bx - Math.round(bx)) < 0.02 || rh.durs[i] >= 1.5, chord: new Set(c.pcs.map(mod)), bass: bassOf(c), bassPrev: prevC ? bassOf(prevC) : null, bassMove };
    });
    const startFrom = ag.last ?? Math.round((M.reg[0] + M.reg[1]) / 2);
    const desired = desiredFrom(entry.th, startFrom + entry.shift);
    const ps = realizePhrase(rng, M, slots, { prevNote: ag.last, desired: desired.slice(0, n), tries: 8 });
    const bellP = lerp(A.bell.density, B.bell.density, mw(t0));
    for (let i = 0; i < n; i++) {
      const bx = pos[i], iv = beatIv(bx), cu = cuesAt(cur, tgt, bx / Math.max(1, beats.length));
      const t = beatT(bx) + gauss(rng) * cuesAt(cur, tgt, t0 / dur).jit * iv * 0.5;
      if (t < fadeIn || t > end) continue;
      const secs = rh.durs[i] * iv, last = i === n - 1;
      const inst = instAt(t, A.inst, B.inst);
      notes.push({ t, freq: hz(ps[i]), dur: Math.max(0.12, secs * (M.rhythm.kind === 'long' ? 1.1 : 0.92)), amp: 0.04 * (slots[i].strong ? 1 : 0.82) * (0.8 + rng() * 0.4), pan: (rng() * 2 - 1) * 0.5, inst, layer: 'melody', agent: ag.a, semi: ps[i], last });
      // the bell voice (Pärt): nearest note of the chord above (+1) or below (-1), alternating; inverted into a clash that eases
      if (rng() < bellP) {
        const c = chordAt(chords, t), pcs = new Set(c.pcs.map(mod)); ag.flip = 1 - ag.flip;
        const up = ag.flip === 1; let s = ps[i] + (up ? 1 : -1);
        for (let g = 0; g < 14 && !pcs.has(mod(s)); g++) s += up ? 1 : -1;
        const clash = lerp(A.bell.clash, B.bell.clash, mw(t)), sign = clash > 0.01 ? (mw(t) < 0.5 || B.bell.clash === 0 ? A.bell.sign : B.bell.sign) : 1;
        notes.push({ t: t + 0.01, freq: hz(s) * Math.pow(2, (sign * 100 * clash) / 1200), dur: Math.max(1.6, secs * 1.8), amp: 0.032, pan: (rng() * 2 - 1) * 0.6, inst: 'bell', layer: 'bell', agent: ag.a, semi: s, clash });
      }
    }
    ag.last = ps[n - 1];
    // silence after the phrase: Eno asks for at least twice the sound in the slow moods
    const gap = M.rhythm.gap * total * (0.8 + rng() * 0.5);
    ag.bi = x + gap + (M.rhythm.kind === 'long' ? 0 : 0.25 * rng());
  }

  // ---- process layers ----
  // Euclidean ostinato: k hits spread over n steps across a bar of four beats, in the moods that have one
  for (let b = 0; b * 4 + 4 < beats.length - 1; b++) {
    const t0 = beatT(b * 4); if (t0 < fadeIn + 2 || t0 > end) continue;
    const id = moodAt(t0), M = MOODS[id], O = OSTINATO[id]; if (!O || !M.layers.ostinato) continue;
    const gate = lerp(A.layers.ostinato, B.layers.ostinato, win(t0 / dur, WINDOWS.tex[0], WINDOWS.tex[1])); if (gate <= 0 || rng() > Math.min(1, gate + 0.3)) continue;
    const pat = euclid(O.k, O.n, 0), c = chordAt(chords, t0); const cp = [...c.pcs].map(mod); let hit = 0;
    for (let s = 0; s < O.n; s++) {
      if (!pat[s]) continue;
      const bx = b * 4 + (s * 4) / O.n, t = beatT(bx) + gauss(rng) * cuesAt(cur, tgt, t0 / dur).jit * 0.1 * beatIv(bx);
      const semi = O.pitches ? O.base + O.pitches[hit % O.pitches.length] : O.base + 12 * Math.floor(hit / cp.length) % 24 + cp[hit % cp.length];
      notes.push({ t, freq: hz(semi), dur: (4 / O.n) * beatIv(bx) * 0.9, amp: 0.034 * O.amp * (hit === 0 ? 1.25 : 1), pan: 0, inst: M.inst, layer: 'ostinato', semi }); hit++;
    }
  }
  // Xenakis clouds: clumps of grains whose density is the parameter; a few grains sit a semitone off a chord note in the tense moods
  { let t = fadeIn + 6;
    while (t < end) {
      const id = moodAt(t), M = MOODS[id]; t += 1.2 + (-Math.log(1 - rng())) * (id === 'anxious' ? 3.5 : 5);
      if (t > end || !M.layers.cloud) continue;
      const c = chordAt(chords, t), k = 4 + Math.floor(rng() * 6); let tg = t;
      for (let g = 0; g < k; g++) {
        tg += 0.04 + (-Math.log(1 - rng())) * 0.12;
        const pc = c.pcs[Math.floor(rng() * c.pcs.length)], off = id === 'anxious' && rng() < 0.3 ? (rng() < 0.5 ? 1 : -1) : 0, semi = 36 + mod(pc) + 12 * Math.floor(rng() * 2) + off;
        notes.push({ t: tg, freq: hz(semi), dur: 0.16 + rng() * 0.2, amp: 0.012 + rng() * 0.008, pan: (rng() * 2 - 1) * 0.8, inst: M.inst, layer: 'cloud', semi });
      }
    } }
  notes.sort((p, q) => p.t - q.t);
  return { beats, chords, notes, themes: bank.length };
}
