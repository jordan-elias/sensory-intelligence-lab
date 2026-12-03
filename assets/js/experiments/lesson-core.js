/**
 * /assets/js/experiments/lesson-core.js
 * The logic behind the hands-on lessons (chop a sound; rhythm and melody). Pure: no page, no audio device.
 * A lesson has goals ("cut at least 4 slices"). The tools report what you did and the goals tick themselves.
 */
import { euclid } from './rng.js';

/** A set of goals that can be ticked once each. mark() says whether this tick was new. */
export function makeGoals(list) {
  const done = new Set();
  return {
    list,
    mark(id) { if (!list.some(g => g.id === id) || done.has(id)) return false; done.add(id); return true; },
    has: id => done.has(id),
    count: () => done.size,
    all: () => list.every(g => done.has(g.id)),
  };
}

// ── chopping ────────────────────────────────────────────────────────
export const MIN_SLICE = 0.06, MAX_SLICES = 12;
/** Adds a cut at time t (seconds), keeping cuts sorted and not too close to each other or to the ends. */
export function addCut(cuts, t, dur) {
  if (!(t > MIN_SLICE && t < dur - MIN_SLICE)) return cuts;
  if (cuts.some(c => Math.abs(c - t) < MIN_SLICE)) return cuts;
  if (cuts.length + 1 >= MAX_SLICES) return cuts;
  return [...cuts, t].sort((a, b) => a - b);
}
/** The pieces between the cuts: [{start, end}]. */
export function slicesOf(cuts, dur) {
  const e = [0, ...cuts, dur]; const out = [];
  for (let i = 0; i < e.length - 1; i++) out.push({ start: e[i], end: e[i + 1] });
  return out;
}
/** An arrangement is steps holding a slice number (0-based) or null for a rest. It counts when it is a real rearrangement. */
export function arrangementOk(seq, sliceCount) {
  const used = seq.filter(v => v != null && v < sliceCount);
  if (used.length < 4 || new Set(used).size < 3) return false;
  const original = used.every((v, i) => v === i % sliceCount);
  return !original;
}
/** What plays when: one event per filled step. */
export function arrangementEvents(seq, slices, stepSeconds) {
  const out = [];
  seq.forEach((v, i) => { if (v != null && slices[v]) out.push({ at: i * stepSeconds, start: slices[v].start, end: slices[v].end, slice: v }); });
  return out;
}
/** Peaks for drawing a waveform: n columns of the largest absolute value. */
export function peaksOf(data, n) {
  const out = new Float32Array(n), size = Math.max(1, Math.floor(data.length / n));
  for (let i = 0; i < n; i++) { let m = 0; const a = i * size, b = Math.min(data.length, a + size); for (let j = a; j < b; j++) { const v = Math.abs(data[j]); if (v > m) m = v; } out[i] = m; }
  return out;
}
/** A built-in sound with four clearly different parts, so cutting it is easy to hear: a low pluck, a hiss, a rising tone, a bell. 2.4 seconds. */
export function demoSound(sr = 44100) {
  const dur = 2.4, n = Math.floor(dur * sr), d = new Float32Array(n); let seed = 12345;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 * 2 - 1; };
  const part = (t0, t1, f) => { for (let i = Math.floor(t0 * sr); i < Math.floor(t1 * sr) && i < n; i++) d[i] += f((i / sr) - t0, t1 - t0); };
  part(0.0, 0.6, (t) => 0.8 * Math.exp(-t * 7) * (Math.sin(2 * Math.PI * 98 * t) + 0.4 * Math.sin(2 * Math.PI * 196 * t)));
  part(0.6, 1.2, (t) => { const e = Math.exp(-t * 9); return 0.5 * e * rnd(); });
  part(1.2, 1.8, (t, L) => 0.6 * Math.sin(Math.PI * t / L) * Math.sin(2 * Math.PI * (330 * t + 300 * t * t / L)));
  part(1.8, 2.4, (t) => 0.5 * Math.exp(-t * 4) * (Math.sin(2 * Math.PI * 660 * t) + 0.5 * Math.sin(2 * Math.PI * 1583 * t) + 0.25 * Math.sin(2 * Math.PI * 2420 * t)));
  return d;
}

// ── rhythm and melody ───────────────────────────────────────────────
export const STEPS = 16;
export const DEGREES = [0, 2, 4, 7, 9];           // a pentatonic scale: any order sounds fine
export const DEGREE_NAMES = ['C', 'D', 'E', 'G', 'A'];
export const RHYTHMS = [
  { id: 'even', label: 'Even', on: Array.from({ length: STEPS }, (_, i) => i % 2 === 0) },
  { id: 'long-short', label: 'Long, short, short', on: Array.from({ length: STEPS }, (_, i) => [0, 4, 6, 8, 12, 14].includes(i)) },
  { id: 'euclid5', label: 'Five spread out', on: euclid(5, STEPS, 0).map(Boolean) },
  { id: 'syncopated', label: 'Off the beat', on: Array.from({ length: STEPS }, (_, i) => [0, 3, 6, 10, 12].includes(i)) },
  { id: 'dense', label: 'Busy', on: Array.from({ length: STEPS }, (_, i) => i % 4 !== 3) },
];
export const hitCount = on => on.reduce((n, v) => n + (v ? 1 : 0), 0);
/** The note (degree index) that sounds on each hit: the melody's pitches in order, repeating if there are more hits than pitches. */
export function melodyOnHits(on, pitches) {
  if (!pitches.length) return [];
  let k = 0; return on.map(v => (v ? pitches[k++ % pitches.length] : null));
}
/** Events for playing: step i at time i*stepSeconds, with the degree played there. */
export function noteEvents(on, pitches, stepSeconds) {
  return melodyOnHits(on, pitches).map((p, i) => (p == null ? null : { at: i * stepSeconds, degree: p })).filter(Boolean);
}
/** The melody counts when it has at least 5 pitches and at least 3 different ones. */
export const melodyOk = pitches => pitches.length >= 5 && new Set(pitches).size >= 3;
export const rhythmOk = on => hitCount(on) >= 5;
export const sameOnsets = (a, b) => a.length === b.length && a.every((v, i) => !!v === !!b[i]);
/** A plain-text description to keep: the rhythm as x and dots, then the notes in order. */
export function describe(on, pitches) {
  return 'Rhythm: ' + on.map(v => (v ? 'x' : '·')).join(' ') + '\nNotes: ' + pitches.map(p => DEGREE_NAMES[p]).join(' ');
}

/** Mixes the arranged slices into one loop of steps*stepSeconds. Slices run past their step into the next; the end of the loop is cut. Short fades keep the edges from clicking. */
export function renderArrangement(data, sr, seq, slices, stepSeconds, fadeMs = 5) {
  const n = Math.floor(seq.length * stepSeconds * sr), out = new Float32Array(n), fade = Math.max(1, Math.floor(sr * fadeMs / 1000));
  for (const e of arrangementEvents(seq, slices, stepSeconds)) {
    const a = Math.floor(e.start * sr), b = Math.min(data.length, Math.floor(e.end * sr)), at = Math.floor(e.at * sr), len = b - a;
    for (let i = 0; i < len && at + i < n; i++) { const f = Math.min(1, i / fade, (len - 1 - i) / fade); out[at + i] += data[a + i] * f; }
  }
  let peak = 0; for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0.95) for (let i = 0; i < n; i++) out[i] *= 0.95 / peak;
  return out;
}
