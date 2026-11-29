/**
 * /assets/js/regulation/harmony.js
 * Chords that move the way Tymoczko describes good voice leading: the next chord is chosen by how well it suits the mood AND by how
 * little the voices have to travel to reach it. Pure and seeded.
 */
import { MOODS } from './moods.js';
import { win, lerp, WINDOWS } from './cues.js';

/** Permutations of a short array (n <= 6). */
function perms(a) { if (a.length <= 1) return [a]; const o = []; a.forEach((x, i) => { for (const p of perms([...a.slice(0, i), ...a.slice(i + 1)])) o.push([x, ...p]); }); return o; }

/** The octave placement of pitch class pc that is nearest to semitone `near`, inside [lo, hi]. */
function nearest(pc, near, lo, hi) {
  let best = null;
  for (let s = Math.ceil((lo - pc) / 12) * 12 + pc; s <= hi; s += 12) if (best === null || Math.abs(s - near) < Math.abs(best - near)) best = s;
  return best === null ? Math.round(near) : best;
}

/** Voice a chord for `nv` voices: every pitch class is present (the first is doubled when there are spare voices), and the total travel from the previous voicing is smallest. */
export function voiceChord(prev, pcs, nv, lo, hi) {
  const tgt = []; for (let i = 0; i < nv; i++) tgt.push(pcs[i % pcs.length]);
  const uniq = []; const seen = new Set();
  for (const p of perms(tgt.slice(0, 6))) { const k = p.join(','); if (!seen.has(k)) { seen.add(k); uniq.push(p); } }
  let best = null;
  for (const p of uniq) {
    let cost = 0; const v = [];
    for (let i = 0; i < nv; i++) {
      const near = prev ? prev[i] : lo + (hi - lo) * (i + 0.5) / nv;
      const s = nearest(((p[i] % 12) + 12) % 12, near, lo, hi); v.push(s); cost += Math.abs(s - near);
    }
    // voices keep their order from lowest to highest, so the lines never cross
    const sorted = [...v].sort((a, b) => a - b); if (prev) { cost += v.reduce((t, x, i) => t + (x !== sorted[i] ? 1.5 : 0), 0); }
    if (!best || cost < best.cost) best = { voicing: prev ? v : sorted, cost };
  }
  return best;
}

/**
 * The chord track of a journey: [{ t, dur, glide, pcs, voicing }]. The first chord is the starting mood's home chord and the last is
 * the target's. In between each chord is picked from both moods' chords (the target's share grows through the harmony window),
 * weighted by how much the mood likes it and by exp(-travel / 3), so chords both moods share act as pivots.
 */
export function chordTrack(rng, cur, tgt, dur = 300, { fadeIn = 4, fadeOut = 10 } = {}) {
  const A = MOODS[cur], B = MOODS[tgt], nv = Math.max(3, Math.min(5, Math.round((A.chords[0].pcs.length + 2))));
  const out = []; let t = 0, prev = null;
  const nvFor = 4;
  while (t < dur - fadeOut) {
    const p = t / dur, m = win(p, WINDOWS.harm[0], WINDOWS.harm[1]), pace = win(p, WINDOWS.tempo[0], WINDOWS.tempo[1]);
    const lo = lerp(A.range[0], B.range[0], pace), hi = lerp(A.range[1], B.range[1], pace);
    const len = lerp(rand(rng, A.chordLen), rand(rng, B.chordLen), pace), glide = Math.min(lerp(A.glide, B.glide, pace), len * 0.5);
    let pick;
    const lastChord = t + len >= dur - fadeOut - 6;
    if (!prev) pick = A.chords[0];
    else if (lastChord) pick = B.chords[0];
    else {
      const cands = [];
      for (const c of A.chords) cands.push({ c, w: c.w * (1 - m) });
      for (const c of B.chords) cands.push({ c, w: c.w * m });
      // merge chords with the same notes (pivots), and score travel
      const merged = new Map();
      for (const k of cands) { const key = [...k.c.pcs].sort((x, y) => x - y).join(','); const e = merged.get(key); if (e) e.w += k.w; else merged.set(key, { c: k.c, w: k.w }); }
      const scored = [];
      for (const e of merged.values()) { if (e.w <= 0) continue; const v = voiceChord(prev.voicing, e.c.pcs, nvFor, Math.round(lo), Math.round(hi)); const same = JSON.stringify([...e.c.pcs].sort()) === JSON.stringify([...prev.pcs].sort()); scored.push({ c: e.c, w: e.w * Math.exp(-v.cost / 6) * (same ? 0.15 : 1) }); }
      const sum = scored.reduce((s, x) => s + x.w, 0); let r = rng() * sum; pick = scored[scored.length - 1].c; for (const x of scored) { r -= x.w; if (r <= 0) { pick = x.c; break; } }
    }
    const v = voiceChord(prev && prev.voicing, pick.pcs, nvFor, Math.round(lo), Math.round(hi));
    const e = { t, dur: len, glide, pcs: pick.pcs, voicing: v.voicing, cost: prev ? v.cost : 0 }; out.push(e); prev = e; t += len;
  }
  return out;
}
const rand = (rng, [a, b]) => a + rng() * (b - a);
export const chordAt = (chords, t) => { let c = chords[0]; for (const x of chords) { if (x.t <= t) c = x; else break; } return c; };
