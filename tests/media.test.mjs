import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock, nextSpeed, peaks, tide, canAnalyse, audioTypes, videoTypes } from '../client/media.ts';

test('common media extensions register only once', () => {
  for (const x of ['mp3', 'm4a', 'wav', 'flac']) assert.ok(audioTypes.includes(x));
  for (const x of ['mov', 'mp4', 'webm']) assert.ok(videoTypes.includes(x));
  assert.equal(new Set([...audioTypes, ...videoTypes]).size, audioTypes.length + videoTypes.length);
});
test('both controls use the same clock and speed sequence', () => {
  assert.equal(clock(NaN), '0:00');
  assert.equal(clock(3661.75), '1:01:01');
  assert.equal(clock(9.5), '0:09');
  assert.equal(nextSpeed(1), 1.25);
  assert.equal(nextSpeed(2), 0.75);
  assert.equal(nextSpeed(0.75), 1);
});
test('silent channels, right-channel transients and trailing samples', () => {
  const a = new Float32Array(5),
    b = Float32Array.from([0, -0.5, 0, 0, 1]);
  assert.deepEqual(peaks([a, b], 2), [0.5, 1]);
  assert.ok(peaks([a], 120).every((v) => v === 0));
  assert.doesNotMatch(tide(peaks([a], 120)), /NaN|Infinity/);
  assert.notEqual(tide(peaks([a, b], 120)), tide(peaks([a], 120)));
});
test('skip unbounded extra waveform decoding', () => {
  assert.ok(canAnalyse(150, 2048));
  for (const n of [NaN, 0, Infinity, 3600]) assert.ok(!canAnalyse(n, 2048));
  assert.ok(!canAnalyse(12, 100 * 1024 ** 2));
});
