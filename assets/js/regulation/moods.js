/**
 * /assets/js/regulation/moods.js
 * What each mood IS as music: its harmony (a small set of chords), the rules its melody obeys (a few lines of counterpoint),
 * its bell voice, its rhythm process, its layers and its instrument. Pure data, no Web Audio, so it can be tested.
 *
 * The ideas come from composers who let a rule run the music (see docs/regulation-research): Fux and Bach (a melody is the best
 * next note under rules), Tymoczko (chords move by the smallest voice change), Pärt (a bell voice built from the notes of one triad,
 * inverted here into a clash that eases), Eno (loops of unequal length, silence longer than sound), Reich (phase drift),
 * Riley (agents advancing through shared material, kept near each other), Xenakis (clouds of notes steered by density),
 * Hiller (generate candidates, score them, keep the best), Messiaen (each pitch has its own character) and Ligeti (cycles that never line up).
 * Every value is a hypothesis to be tuned by ear. Nothing here claims an effect on the body.
 *
 * All pitches are whole semitones above one shared tonic (E2, 82.41 Hz), so moves between moods are made through shared notes.
 */
export const TONIC_HZ = 82.41;
export const hz = s => TONIC_HZ * Math.pow(2, s / 12);

export const MOOD_IDS = ['anxious', 'tired', 'angry', 'overstim', 'calm', 'alert', 'grounded', 'energized'];

/**
 * scale: pitch classes. chords: [{pcs, w}] with a weight for how at home it is (the first is home). chordLen: seconds [min, max].
 * glide: seconds a chord change takes. range: where the drone voices sit; reg: where the melody sits (semitones above the tonic).
 * rules: the counterpoint of the melody (see counterpoint.js). phrase: notes per phrase and what the phrase is for.
 * rhythm: kind and the length of notes in beats. bell: the bell voice. layers: extra processes. inst: instrument of the melody. echo: wet level.
 */
export const MOODS = {
  calm: {
    scale: [0, 2, 4, 7, 9],
    chords: [{ pcs: [0, 4, 7], w: 3 }, { pcs: [0, 2, 7], w: 2 }, { pcs: [9, 0, 4], w: 2 }, { pcs: [2, 7, 9], w: 1.5 }],
    chordLen: [22, 38], glide: 6, range: [3, 26], reg: [24, 48], echo: 0.6,
    rules: { maxLeap: 7, leapCost: 0.28, repeatCost: 1.1, strong: 2.4, dissonance: 0.1, clash: 0, temp: 0.8, contour: 'arch', ending: 'resolve', variety: 0.6, bassCheck: true },
    phrase: { len: [3, 5], span: 12, develop: 0.7 },
    rhythm: { kind: 'long', beats: [2, 3, 4, 6], gap: 2.2 },
    bell: { mode: 'triad', density: 0.55, sign: 1, clash: 0 },
    agents: 2, layers: { cloud: 0, ostinato: 0 }, inst: 'softbell',
  },
  grounded: {
    scale: [0, 7, 12],
    chords: [{ pcs: [0, 7], w: 5 }, { pcs: [0, 5, 7], w: 1 }],
    chordLen: [40, 70], glide: 8, range: [-7, 12], reg: [12, 31], echo: 0.4,
    rules: { maxLeap: 12, leapCost: 0.05, repeatCost: 0, strong: 3, dissonance: 0, clash: 0, temp: 0.5, contour: 'flat', ending: 'resolve', variety: 0.2, bassCheck: false },
    phrase: { len: [2, 3], span: 12, develop: 0.4 },
    rhythm: { kind: 'long', beats: [4, 6, 8], gap: 2.5 },
    bell: { mode: 'triad', density: 0.8, sign: 1, clash: 0 },
    agents: 1, layers: { cloud: 0, ostinato: 0 }, inst: 'organ',
  },
  tired: {
    scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [{ pcs: [0, 3, 7], w: 3 }, { pcs: [10, 2, 5], w: 2 }, { pcs: [5, 8, 0], w: 1.5 }, { pcs: [7, 10, 2], w: 1 }],
    chordLen: [16, 28], glide: 4, range: [0, 19], reg: [12, 36], echo: 0.5,
    rules: { maxLeap: 5, leapCost: 0.4, repeatCost: 0.6, strong: 1.6, dissonance: 0.3, clash: 0.2, temp: 0.9, contour: 'fall', ending: 'trail', variety: 0.4, bassCheck: true },
    phrase: { len: [3, 5], span: 10, develop: 0.8 },
    rhythm: { kind: 'long', beats: [2, 3, 4], gap: 2.2 },
    bell: { mode: 'triad', density: 0.4, sign: 1, clash: 0.12 },
    agents: 1, layers: { cloud: 0, ostinato: 0 }, inst: 'felt',
  },
  anxious: {
    scale: [0, 1, 3, 5, 6, 8, 10],
    chords: [{ pcs: [0, 3, 6], w: 2 }, { pcs: [1, 5, 8], w: 1.5 }, { pcs: [11, 2, 5], w: 2 }, { pcs: [8, 0, 3], w: 1 }],
    chordLen: [5, 9], glide: 0.5, range: [0, 22], reg: [19, 43], echo: 0.1,
    rules: { maxLeap: 10, leapCost: 0.1, repeatCost: -0.4, strong: -1.0, dissonance: 0.9, clash: 1.6, temp: 1.3, contour: 'rise', ending: 'hang', variety: 0.2, bassCheck: false },
    phrase: { len: [3, 6], span: 9, develop: 0.85 },
    rhythm: { kind: 'burst', beats: [0.25, 0.25, 0.5], gap: 1.8, rests: 0.25 },
    bell: { mode: 'clash', density: 0.35, sign: 1, clash: 1 },
    agents: 2, layers: { cloud: 1, ostinato: 0 }, inst: 'glass',
  },
  angry: {
    scale: [0, 1, 3, 5, 7, 8, 10],
    chords: [{ pcs: [0, 7], w: 3 }, { pcs: [0, 1, 7], w: 1.5 }, { pcs: [1, 8], w: 1.5 }, { pcs: [10, 5, 0], w: 1 }],
    chordLen: [7, 12], glide: 0.08, range: [-5, 17], reg: [7, 31], echo: 0.04,
    rules: { maxLeap: 12, leapCost: 0.05, repeatCost: -1.5, strong: 1.0, dissonance: 0.6, clash: 1.0, temp: 0.6, contour: 'insist', ending: 'cut', variety: 0, bassCheck: false },
    phrase: { len: [4, 8], span: 7, develop: 0.5 },
    rhythm: { kind: 'euclid', k: 5, n: 8, beats: [0.5], gap: 0.3 },
    bell: { mode: 'clash', density: 0.4, sign: -1, clash: 1 },
    agents: 1, layers: { cloud: 0, ostinato: 1 }, inst: 'buzz',
  },
  overstim: {
    scale: [0, 2, 4, 6, 8, 10],
    chords: [{ pcs: [0, 4, 8], w: 2 }, { pcs: [2, 6, 10], w: 2 }, { pcs: [0, 2, 6, 8], w: 1 }],
    chordLen: [4, 8], glide: 0.15, range: [5, 29], reg: [36, 64], echo: 0.1,
    rules: { maxLeap: 9, leapCost: 0.1, repeatCost: 0.8, strong: 0.3, dissonance: 0.7, clash: 0.3, temp: 1.5, contour: 'saw', ending: 'cut', variety: 0.5, bassCheck: false },
    phrase: { len: [5, 9], span: 14, develop: 0.4 },
    rhythm: { kind: 'run', beats: [0.5], gap: 0.8 },
    bell: { mode: 'clash', density: 0.2, sign: 1, clash: 0.6 },
    agents: 3, layers: { cloud: 1, ostinato: 0 }, inst: 'fmbell',
  },
  alert: {
    scale: [0, 2, 4, 6, 7, 9, 11],
    chords: [{ pcs: [0, 4, 7, 11], w: 3 }, { pcs: [2, 6, 9], w: 2 }, { pcs: [7, 11, 2], w: 1.5 }],
    chordLen: [10, 18], glide: 0.6, range: [5, 28], reg: [24, 46], echo: 0.12,
    rules: { maxLeap: 7, leapCost: 0.2, repeatCost: 0.5, strong: 2.0, dissonance: 0.2, clash: 0, temp: 0.9, contour: 'arch', ending: 'open', variety: 0.5, bassCheck: true },
    phrase: { len: [4, 5], span: 9, develop: 0.7 },
    rhythm: { kind: 'euclid', k: 3, n: 8, beats: [0.5], gap: 0.8 },
    bell: { mode: 'triad', density: 0.4, sign: 1, clash: 0 },
    agents: 2, layers: { cloud: 0, ostinato: 0 }, inst: 'kalimba',
  },
  energized: {
    scale: [0, 2, 4, 7, 9, 10],
    chords: [{ pcs: [0, 4, 7], w: 3 }, { pcs: [2, 5, 9], w: 1.5 }, { pcs: [5, 9, 0], w: 2 }, { pcs: [10, 2, 5], w: 1.5 }],
    chordLen: [6, 11], glide: 0.5, range: [5, 28], reg: [24, 52], echo: 0.12,
    rules: { maxLeap: 9, leapCost: 0.15, repeatCost: 0.3, strong: 1.8, dissonance: 0.2, clash: 0.05, temp: 1.0, contour: 'rise', ending: 'peak', variety: 0.4, bassCheck: true },
    phrase: { len: [4, 7], span: 12, develop: 0.8 },
    rhythm: { kind: 'euclid', k: 7, n: 12, beats: [1 / 3], gap: 0.5 },
    bell: { mode: 'triad', density: 0.3, sign: 1, clash: 0.05 },
    agents: 2, layers: { cloud: 0, ostinato: 1 }, inst: 'pluck',
  },
};

/** Instruments: each a few partials [ratio, amplitude, decay scale], an envelope and a filter. All synthesised in the browser (instruments.js). */
export const INSTRUMENTS = {
  softbell: { parts: [[1, 1, 1], [2, 0.22, 0.7], [3, 0.07, 0.5]], att: 0.9, rel: 1.6, cutoff: 2400, sweep: 0 },
  organ: { parts: [[1, 1, 1], [2, 0.6, 1], [3, 0.35, 1], [4, 0.2, 1]], att: 1.2, rel: 2, cutoff: 900, sweep: 0, chorus: 7 },
  felt: { parts: [[1, 1, 1], [2, 0.35, 0.6], [3, 0.1, 0.4]], att: 0.05, rel: 2.5, cutoff: 700, sweep: 0, droop: 30, decay: true },
  glass: { parts: [[1, 1, 1], [3, 0.5, 0.6], [5, 0.3, 0.4]], att: 0.004, rel: 0.25, cutoff: 5200, sweep: 0, decay: true },
  buzz: { parts: [[1, 1, 1], [2, 0.7, 1], [3, 0.55, 1], [4, 0.45, 1], [5, 0.38, 1], [6, 0.3, 1], [7, 0.25, 1]], att: 0.002, rel: 0.08, cutoff: 2600, drive: true },
  fmbell: { parts: [[1, 1, 1]], fm: { ratio: 3.5, index: 3.2 }, att: 0.002, rel: 0.2, cutoff: 7000, sweep: 0, decay: true },
  kalimba: { parts: [[1, 1, 1], [5.4, 0.3, 0.25], [2, 0.12, 0.5]], att: 0.003, rel: 0.4, cutoff: 4200, sweep: 0, decay: true },
  pluck: { parts: [[1, 1, 1], [2, 0.5, 1], [3, 0.33, 1], [4, 0.25, 1]], att: 0.003, rel: 0.25, cutoff: 3000, decay: true },
  bell: { parts: [[1, 1, 1], [2.4, 0.25, 0.5], [5.9, 0.1, 0.3]], att: 0.004, rel: 1.2, cutoff: 6000, sweep: 0, decay: true },
};
