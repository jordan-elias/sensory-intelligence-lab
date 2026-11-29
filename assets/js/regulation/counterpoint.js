/**
 * /assets/js/regulation/counterpoint.js
 * The melody as rules, in the way a counterpoint student chooses the next note: a few penalties and rewards decide which notes are
 * allowed and which are best; chance only chooses among the good ones (a softmax with a mood-dependent temperature).
 *
 * The rules (all weights come from the mood, see moods.js):
 *  - steps are free, leaps cost, and a leap larger than maxLeap is not allowed (Fux);
 *  - after a leap the line turns back by a step (Fux, Bach);
 *  - on a strong beat prefer a note of the chord, or in anxious and angry moods a note one semitone from a chord tone (a clash that is not resolved);
 *  - a note off the chord on a weak beat should be reached by a step (passing tone);
 *  - no parallel fifths or octaves with the bass (Bach) in the consonant moods;
 *  - the line follows a contour (arch, rise, fall, flat, saw, insist) and uses a variety of pitch classes;
 *  - the last note of a phrase follows the mood's ending: resolve, hang (stop on a leading tone), cut, trail, open or peak.
 * A phrase is generated several times and scored as a whole, and the best is kept (Hiller). Later phrases are developed from the first
 * by a transformation (sequence, inversion, fragment, reversal, extension) and then repaired by the same rules.
 * Pure and seeded.
 */
export const mod = n => ((n % 12) + 12) % 12;
const PERFECT = new Set([0, 7]), HARSH = new Set([1, 2, 6, 10, 11]);

/** Contour target as a height (0-1) at position x (0-1) in the phrase. */
export function contourHeight(kind, x) {
  switch (kind) {
    case 'arch': return 0.3 + 0.45 * Math.sin(Math.PI * Math.min(1, Math.max(0, x)));
    case 'rise': return 0.2 + 0.6 * x;
    case 'fall': return 0.8 - 0.6 * x;
    case 'saw': return 0.25 + 0.55 * ((x * 2) % 1);
    case 'insist': return 0.3;
    default: return 0.45; // flat
  }
}

/**
 * Score one candidate note. c: { prev, prevDir, prevLeap, run, dir, repeats, pos, len, strong, chord:Set, scale:Set, lo, hi, target, bass, bassPrev,
 * used:Map, last, phraseMax, desired }. R: the mood's rules.
 */
export function scoreNote(c, n, R) {
  if (n < c.lo || n > c.hi) return -Infinity;
  const pc = mod(n); if (!c.scale.has(pc)) return -Infinity;
  let s = 0;
  if (c.prev != null) {
    const d = n - c.prev, a = Math.abs(d);
    if (a > R.maxLeap) return -Infinity;
    if (a === 0) { s -= R.repeatCost; if (c.repeats >= 2 && R.repeatCost > 0) s -= 2; }
    else if (a <= 2) s += 0.3;
    else s -= R.leapCost * (a - 2);
    if (c.prevLeap) { if (a > 0 && a <= 2 && Math.sign(d) !== c.prevDir) s += 1.2; else if (a > 2 && Math.sign(d) === c.prevDir) s -= 1.5; }
    if (c.run >= 4 && d !== 0 && Math.sign(d) === c.dir && !['rise', 'fall', 'saw'].includes(R.contour)) s -= 1;
    if (!c.chord.has(pc) && !c.strong && a > 2) s -= 1.2 * (1 - R.dissonance);
    if (R.bassCheck && c.bass != null && c.bassPrev != null && d !== 0) {
      const before = mod(c.prev - c.bassPrev), after = mod(n - c.bass);
      if (PERFECT.has(before) && before === after && Math.sign(d) === Math.sign(c.bassMove || 0) && c.bassMove) s -= 3;
    }
  }
  const inChord = c.chord.has(pc), clashTone = !inChord && (c.chord.has(mod(pc + 1)) || c.chord.has(mod(pc - 1)));
  if (c.strong) {
    if (inChord) s += R.strong; else s += (clashTone ? R.clash : 0) - (1 - R.dissonance) * Math.max(0, R.strong) * 0.5;
    if (R.bassCheck && c.bass != null && HARSH.has(mod(n - c.bass))) s -= 1 * (1 - R.dissonance);
  } else s += inChord ? 0.6 : (R.dissonance > 0.4 ? 0.3 : 0.5);
  s -= 0.12 * Math.abs(n - c.target);
  if (c.desired != null) s -= 0.8 * Math.abs(n - c.desired);
  const u = c.used.get(pc) || 0; if (u > 0) s -= R.variety * u * 0.6;
  if (c.last) {
    switch (R.ending) {
      case 'resolve': s += pc === 0 ? 5 : pc === 7 ? 3 : pc === 4 ? 2 : 0; break;
      case 'hang': s += (pc === 11 || pc === 1) ? 5 : pc === 2 ? 3 : pc === 0 ? -4 : 0; break;
      case 'trail': s += (c.prev != null && n < c.prev ? 3 : 0) + (inChord ? 2 : 0); break;
      case 'open': s += (pc === 7 || pc === 9 || pc === 11) ? 4 : pc === 0 ? -2 : 0; break;
      case 'peak': s += 0.3 * (n - c.lo) + (inChord ? 2 : 0); break;
      default: break; // cut: no preference
    }
  }
  return s;
}

/** Pick among candidates with a softmax at the mood's temperature. Returns the note and its score, or null if none is allowed. */
export function pickNote(rng, c, R, cands) {
  const sc = cands.map(n => [n, scoreNote(c, n, R)]).filter(x => x[1] > -Infinity);
  if (!sc.length) return null;
  const mx = Math.max(...sc.map(x => x[1])), T = Math.max(0.15, R.temp);
  const w = sc.map(x => Math.exp((x[1] - mx) / T)), sum = w.reduce((a, b) => a + b, 0);
  let r = rng() * sum; for (let i = 0; i < sc.length; i++) { r -= w[i]; if (r <= 0) return { n: sc[i][0], s: sc[i][1] }; }
  return { n: sc[sc.length - 1][0], s: sc[sc.length - 1][1] };
}

export const scaleNotes = (scalePcs, lo, hi) => { const o = []; for (let n = Math.ceil(lo); n <= hi; n++) if (scalePcs.has(mod(n))) o.push(n); return o; };

/**
 * Realize a phrase: slots = [{ strong, chord:Set, bass, bassPrev, bassMove }] one per note. Samples `tries` candidate phrases, scores each as a whole
 * (the sum of its note scores plus a bonus for variety and a fitting contour) and returns the best as an array of notes (semitones).
 * start: the previous note (for continuity), desired: pitches a developed phrase should stay near.
 */
export function realizePhrase(rng, M, slots, { prevNote = null, desired = null, tries = 8 } = {}) {
  const R = M.rules, [lo, hi] = M.reg, scale = new Set(M.scale.map(mod)); for (const sl of slots) for (const pc of sl.chord) scale.add(mod(pc)); // chord notes are always playable
  const cands = scaleNotes(scale, lo, hi), n = slots.length;
  const span = M.phrase.span, centre = prevNote != null ? Math.min(hi - span / 2, Math.max(lo + span / 2, prevNote)) : (lo + hi) / 2;
  let best = null;
  for (let k = 0; k < tries; k++) {
    const out = []; let total = 0, prev = prevNote, prevDir = 0, prevLeap = false, run = 0, dir = 0, repeats = 0; const used = new Map();
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 1 : i / (n - 1), target = centre - span / 2 + span * contourHeight(R.contour, x);
      const sl = slots[i];
      const c = { prev, prevDir, prevLeap, run, dir, repeats, pos: i, len: n, strong: sl.strong, chord: sl.chord, scale, lo, hi, target, bass: sl.bass, bassPrev: sl.bassPrev, bassMove: sl.bassMove, used, last: i === n - 1, desired: desired ? desired[i] : null };
      const pk = pickNote(rng, c, R, cands); if (!pk) { out.push(prev ?? Math.round(centre)); continue; }
      out.push(pk.n); total += pk.s;
      if (prev != null) { const d = pk.n - prev; prevLeap = Math.abs(d) >= 4; prevDir = Math.sign(d); if (d !== 0 && Math.sign(d) === dir) run++; else run = d === 0 ? run : 1; if (d !== 0) dir = Math.sign(d); repeats = d === 0 ? repeats + 1 : 0; }
      used.set(mod(pk.n), (used.get(mod(pk.n)) || 0) + 1); prev = pk.n;
    }
    const distinct = new Set(out.map(mod)).size / Math.max(1, n);
    total += R.variety * 2 * distinct;
    if (!best || total > best.total) best = { notes: out, total };
  }
  return best.notes;
}

/** Euclidean pattern: k onsets spread as evenly as possible over n steps (rotated by `rot`). */
export function euclid(k, n, rot = 0) { const p = []; for (let i = 0; i < n; i++) p.push(Math.floor(((i + 1) * k) / n) > Math.floor((i * k) / n)); return p.map((_, i) => p[(i + rot) % n]); }

/** Rhythm of a phrase in beats: { durs, leads } (a lead is silence before the note). Slow moods use long notes, anxious ones bursts with rests, angry and energized ones Euclidean patterns. */
export function makeRhythm(rng, M, n) {
  const r = M.rhythm, durs = [], leads = [];
  const pick = a => a[Math.floor(rng() * a.length)];
  if (r.kind === 'euclid') {
    const pat = euclid(r.k, r.n, Math.floor(rng() * r.n)), hits = []; pat.forEach((h, i) => { if (h) hits.push(i); });
    for (let i = 0; i < n; i++) { const a = hits[i % hits.length], b = hits[(i + 1) % hits.length], gap = (b - a + r.n) % r.n || r.n; durs.push(gap * r.beats[0]); leads.push(0); }
  } else if (r.kind === 'burst') { for (let i = 0; i < n; i++) { durs.push(pick(r.beats)); leads.push(i > 0 && rng() < r.rests ? 0.5 : 0); } }
  else if (r.kind === 'run') { for (let i = 0; i < n; i++) { durs.push(r.beats[0] * (rng() < 0.15 ? 2 : 1)); leads.push(0); } }
  else { for (let i = 0; i < n; i++) { durs.push(pick(r.beats)); leads.push(0); } durs[n - 1] *= 1.5; }
  return { durs, leads };
}

/** A theme: the intervals between its notes and its rhythm. */
export const themeOf = (notes, rhythm) => ({ steps: notes.slice(1).map((x, i) => x - notes[i]), durs: rhythm.durs.slice(), leads: rhythm.leads.slice() });

/** Develop a theme by one transformation chosen by weights. Always returns a theme of at least 3 notes. */
export function develop(rng, th, M) {
  const ops = [['sequence', 3], ['invert', 1.5], ['fragment', 1.2], ['retro', 1], ['extend', 1], ['augment', M.rhythm.kind === 'long' ? 0.3 : 1]];
  const sum = ops.reduce((a, b) => a + b[1], 0); let r = rng() * sum, op = 'sequence'; for (const [k, w] of ops) { r -= w; if (r <= 0) { op = k; break; } }
  let steps = th.steps.slice(), durs = th.durs.slice(), leads = th.leads.slice(), shift = 0;
  if (op === 'sequence') shift = (rng() < 0.5 ? -1 : 1) * (rng() < 0.5 ? 2 : 3);
  else if (op === 'invert') steps = steps.map(x => -x);
  else if (op === 'fragment' && steps.length > 3) { steps = steps.slice(0, 3); durs = durs.slice(0, 4); leads = leads.slice(0, 4); }
  else if (op === 'retro') steps = [steps[0], ...steps.slice(1).reverse()];
  else if (op === 'extend') { steps.push(steps[0]); durs.push(durs[0]); leads.push(0); }
  else if (op === 'augment') durs = durs.map(x => x * 1.5);
  while (durs.length < steps.length + 1) { durs.push(durs[durs.length - 1]); leads.push(0); }
  return { th: { steps, durs: durs.slice(0, steps.length + 1), leads: leads.slice(0, steps.length + 1) }, op, shift };
}
/** The pitches a developed theme should stay near, starting at `from`. */
export const desiredFrom = (th, from) => { const d = [from]; for (const s of th.steps) d.push(d[d.length - 1] + s); return d; };
