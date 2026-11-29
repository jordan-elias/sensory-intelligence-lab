/**
 * /assets/js/regulation/features.js
 * Numbers that describe the musical behaviour of a score (not its loudness): used by the tests to check that moods really differ.
 */
import { mod } from './counterpoint.js';
const entropy = counts => { const n = counts.reduce((a, b) => a + b, 0) || 1; return -counts.filter(c => c > 0).reduce((s, c) => s + (c / n) * Math.log2(c / n), 0); };

export function features(score, dur = 300, from = 0, to = dur) {
  const mel = score.notes.filter(n => n.layer === 'melody' && n.t >= from && n.t < to).sort((a, b) => a.t - b.t);
  const all = score.notes.filter(n => n.t >= from && n.t < to), span = Math.max(1, to - from);
  const pcs = new Array(12).fill(0); for (const n of mel) pcs[mod(n.semi)]++;
  const leaps = []; let reps = 0; for (let i = 1; i < mel.length; i++) { if (mel[i].agent !== mel[i - 1].agent) continue; const d = Math.abs(mel[i].semi - mel[i - 1].semi); leaps.push(d); if (d === 0) reps++; }
  let quiet = 0, windows = 0; for (let t = from; t + 5 <= to; t += 5) { windows++; if (!mel.some(n => n.t >= t && n.t < t + 5)) quiet++; }
  const bells = score.notes.filter(n => n.layer === 'bell' && n.t >= from && n.t < to);
  const chords = score.chords.filter(c => c.t >= from && c.t < to);
  let down = 0, moves = 0; for (let i = 1; i < mel.length; i++) { if (mel[i].agent !== mel[i - 1].agent) continue; const d = mel[i].semi - mel[i - 1].semi; if (d) { moves++; if (d < 0) down++; } }
  let minor = 0, major = 0; for (const c of chords) { const has = k => c.pcs.map(mod).includes(k); if (has(3) && !has(4)) minor += c.dur; else if (has(4) && !has(3)) major += c.dur; }
  return {
    descent: moves ? down / moves : 0.5,
    minorShare: minor + major ? minor / (minor + major) : 0.5,
    meanNoteSecs: mel.length ? mel.reduce((a, n) => a + n.dur, 0) / mel.length : 0,
    notesPerSec: all.length / span,
    melodyPerSec: mel.length / span,
    meanLeap: leaps.length ? leaps.reduce((a, b) => a + b, 0) / leaps.length : 0,
    repeatRate: leaps.length ? reps / leaps.length : 0,
    pitchClassEntropy: entropy(pcs),
    meanRegister: mel.length ? mel.reduce((s, n) => s + n.semi, 0) / mel.length : 0,
    silence: windows ? quiet / windows : 0,
    chordsPerMin: (chords.length / span) * 60,
    bellClash: bells.length ? bells.reduce((s, b) => s + (b.clash || 0), 0) / bells.length : 0,
    cloudShare: all.length ? all.filter(n => n.layer === 'cloud').length / all.length : 0,
    ostinatoShare: all.length ? all.filter(n => n.layer === 'ostinato').length / all.length : 0,
  };
}
