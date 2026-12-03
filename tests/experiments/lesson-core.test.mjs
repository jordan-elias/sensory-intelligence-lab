import test from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../../assets/js/experiments/lesson-core.js';

test('goals tick once each and know when all are done', () => {
  const g = L.makeGoals([{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }]);
  assert.equal(g.mark('a'), true); assert.equal(g.mark('a'), false); assert.equal(g.mark('zzz'), false);
  assert.equal(g.all(), false); g.mark('b'); assert.equal(g.all(), true); assert.equal(g.count(), 2);
});
test('cuts stay sorted, apart from each other and from the ends', () => {
  let c = []; c = L.addCut(c, 1.2, 2.4); c = L.addCut(c, 0.6, 2.4); c = L.addCut(c, 0.62, 2.4); c = L.addCut(c, 0.01, 2.4); c = L.addCut(c, 2.39, 2.4);
  assert.deepEqual(c, [0.6, 1.2]);
  const s = L.slicesOf(c, 2.4); assert.equal(s.length, 3); assert.deepEqual(s[0], { start: 0, end: 0.6 }); assert.equal(s[2].end, 2.4);
  let many = []; for (let i = 1; i < 40; i++) many = L.addCut(many, i * 0.1, 5); assert.ok(many.length < L.MAX_SLICES);
});
test('an arrangement counts only when it is a real rearrangement', () => {
  assert.equal(L.arrangementOk([0, 1, 2, 3], 4), false, 'original order');
  assert.equal(L.arrangementOk([3, 1, 2, 0], 4), true);
  assert.equal(L.arrangementOk([2, 2, 2, 2], 4), false, 'one slice only');
  assert.equal(L.arrangementOk([3, null, 1, 0, 2], 4), true, 'rests are fine');
  assert.equal(L.arrangementOk([3, 1, 0], 4), false, 'too short');
});
test('arrangement events skip rests and use the slice times', () => {
  const sl = L.slicesOf([1], 2); const ev = L.arrangementEvents([1, null, 0], sl, 0.5);
  assert.deepEqual(ev, [{ at: 0, start: 1, end: 2, slice: 1 }, { at: 1, start: 0, end: 1, slice: 0 }]);
});
test('the built-in sound has four different parts and draws', () => {
  const d = L.demoSound(8000); assert.equal(d.length, Math.floor(2.4 * 8000));
  const p = L.peaksOf(d, 24); assert.equal(p.length, 24); assert.ok(Math.max(...p) <= 1.5 && Math.max(...p) > 0.1);
  const energy = (a, b) => d.slice(Math.floor(a * 8000), Math.floor(b * 8000)).reduce((s, v) => s + v * v, 0);
  [0, 0.6, 1.2, 1.8].forEach((t, i) => assert.ok(energy(t, t + 0.6) > 1, 'part ' + i + ' has sound'));
});
test('a rhythm gets its notes in order, repeating when there are more hits than notes', () => {
  const on = [true, false, true, false, true, true, false, false, true, false, false, false, false, false, false, false];
  const m = L.melodyOnHits(on, [0, 2, 4]); assert.deepEqual(m.filter(v => v != null), [0, 2, 4, 0, 2]);
  assert.equal(L.hitCount(on), 5); assert.deepEqual(L.melodyOnHits(on, []), []);
  const ev = L.noteEvents(on, [0, 2, 4], 0.25); assert.equal(ev.length, 5); assert.equal(ev[1].at, 0.5);
});
test('the same notes can move onto a new rhythm, and the lesson can tell', () => {
  const a = L.RHYTHMS.find(r => r.id === 'even').on, b = L.RHYTHMS.find(r => r.id === 'syncopated').on;
  assert.equal(L.sameOnsets(a, a), true); assert.equal(L.sameOnsets(a, b), false);
  const p = [0, 1, 2, 3, 4]; assert.deepEqual(L.melodyOnHits(b, p).filter(v => v != null), [0, 1, 2, 3, 4]);
});
test('rhythm and melody thresholds', () => {
  assert.equal(L.rhythmOk(L.RHYTHMS[2].on), true); assert.equal(L.rhythmOk(Array(16).fill(false)), false);
  assert.equal(L.melodyOk([0, 1, 2, 3, 4]), true); assert.equal(L.melodyOk([0, 0, 0, 0, 0]), false); assert.equal(L.melodyOk([0, 1, 2]), false);
  assert.ok(L.describe(L.RHYTHMS[0].on, [0, 2]).includes('Notes: C E'));
  assert.ok(L.RHYTHMS.every(r => r.on.length === L.STEPS && L.hitCount(r.on) >= 4));
});
test('the arranged loop has the length of its steps and the slices in the right places', () => {
  const sr = 1000, data = Float32Array.from({ length: 2000 }, (_, i) => (i < 1000 ? 0.5 : -0.5));
  const sl = L.slicesOf([1], 2); const out = L.renderArrangement(data, sr, [1, 0, null, null], sl, 0.5, 1);
  assert.equal(out.length, 2000); assert.ok(out[200] < -0.1 && out[1200] > 0.1, "slice 2 first, then slice 1");
  assert.ok(Math.max(...out.map(Math.abs)) <= 0.95 + 1e-6);
  assert.ok(L.renderArrangement(data, sr, [null, null], sl, 0.5).every(v => v === 0));
});
