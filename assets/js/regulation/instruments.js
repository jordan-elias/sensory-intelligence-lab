/**
 * /assets/js/regulation/instruments.js
 * The synthesised instruments of the Regulation Engine (Web Audio, no samples). Each note is a few oscillators through a low-pass
 * filter and an envelope. Recipes live in moods.js (INSTRUMENTS). Harmonic partials share one oscillator (a periodic wave), inharmonic
 * partials (a bell's 5.4, 2.4) get their own, and FM bells use a modulator.
 */
import { INSTRUMENTS } from './moods.js';

const waves = new WeakMap();
function waveFor(ctx, key, I) {
  let m = waves.get(ctx); if (!m) { m = new Map(); waves.set(ctx, m); }
  if (!m.has(key)) {
    const h = I.parts.filter(p => Number.isInteger(p[0])), n = Math.max(2, ...h.map(p => p[0]) , 2) + 1, imag = new Float32Array(n);
    for (const [r, a] of h) imag[r] = a;
    m.set(key, h.length ? ctx.createPeriodicWave(new Float32Array(n), imag) : null);
  }
  return m.get(key);
}

/** One shared chain per instrument and pan position (filter, panner, outputs): thousands of notes then cost an oscillator and an envelope each. */
const buses = new WeakMap();
function busFor(ctx, outs, inst, I, pan) {
  let m = buses.get(outs); if (!m) { m = new Map(); buses.set(outs, m); }
  const bin = Math.max(0, Math.min(4, Math.round(((pan || 0) + 1) * 2))), key = inst + '|' + bin;
  if (!m.has(key)) {
    const f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = I.cutoff; p.pan.value = (bin - 2) / 2.5;
    f.connect(p); p.connect(outs.dry); p.connect(outs.send); if (I.drive && outs.drive) p.connect(outs.drive); m.set(key, f);
  }
  return m.get(key);
}

/**
 * Schedule one note. n: { t (absolute seconds), freq, dur, amp, pan, inst }. outs: { dry, send, drive } gain nodes (drive may be null).
 */
export function playNote(ctx, outs, n) {
  const I = INSTRUMENTS[n.inst]; if (!I) return;
  const t0 = n.t, dur = Math.max(0.05, n.dur), rel = I.rel, att = Math.min(I.att, dur * 0.6), stop = t0 + dur + rel + 0.05;
  const env = ctx.createGain(); env.connect(busFor(ctx, outs, n.inst, I, n.pan));
  env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(n.amp, t0 + Math.max(0.002, att));
  if (I.decay) env.gain.exponentialRampToValueAtTime(Math.max(0.0002, n.amp * 0.02), t0 + dur + rel); else { env.gain.setValueAtTime(n.amp, t0 + dur); env.gain.linearRampToValueAtTime(0, t0 + dur + rel); }
  const fEnd = I.droop ? n.freq * Math.pow(2, -I.droop / 1200) : n.freq;
  const osc = (freq, type, wave, detune = 0) => {
    const o = ctx.createOscillator(); if (wave) o.setPeriodicWave(wave); else o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0); if (I.droop) o.frequency.linearRampToValueAtTime(freq * (fEnd / n.freq), t0 + dur + rel);
    if (detune) o.detune.value = detune; o.start(t0); o.stop(stop); return o;
  };
  if (I.fm) {
    const car = osc(n.freq, 'sine'), mod = ctx.createOscillator(), mg = ctx.createGain();
    mod.frequency.value = n.freq * I.fm.ratio; mg.gain.setValueAtTime(n.freq * I.fm.index, t0); mg.gain.exponentialRampToValueAtTime(n.freq * 0.05, t0 + dur + rel);
    mod.connect(mg); mg.connect(car.frequency); mod.start(t0); mod.stop(stop); car.connect(env);
    return;
  }
  const wave = waveFor(ctx, n.inst, I);
  if (wave) { const o = osc(n.freq, null, wave); o.connect(env); if (I.chorus) { const o2 = osc(n.freq, null, wave, I.chorus); o2.connect(env); } }
  for (const [r, a, ds] of I.parts) {
    if (Number.isInteger(r)) continue; const f = n.freq * r; if (f > 16000) continue;
    const o = osc(f, 'sine'), g = ctx.createGain(); g.gain.setValueAtTime(a, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + (dur + rel) * ds); o.connect(g); g.connect(env);
  }
}
