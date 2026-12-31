import assert from "node:assert/strict";
import { test } from "node:test";
import { renderPluck } from "../js/audio.js";
import { lengthToStep, midiToFreq, noteName, stepToMidi } from "../js/music.js";

// Finds the pitch by sliding the sound against itself until it lines up.
function measureNote({ samples, rate }, sampleRate) {
  const from = 8000, size = 6000, match = [];
  for (let lag = 20; lag < 500; lag++) {
    let both = 0, first = 0, second = 0;
    for (let i = from; i < from + size; i++) {
      both += samples[i] * samples[i + lag];
      first += samples[i] ** 2;
      second += samples[i + lag] ** 2;
    }
    match[lag] = both / Math.sqrt(first * second);
  }
  const best = Math.max(...match.slice(20));
  const lag = match.findIndex((m, i) => i > 20 && m > best * 0.97 && m >= match[i - 1] && m >= match[i + 1]);
  const [l, m, r] = [match[lag - 1], match[lag], match[lag + 1]];
  const period = lag + (l - r) / (2 * (l - 2 * m + r));
  return 69 + 12 * Math.log2(sampleRate / period * rate / 440);
}

test("plucked notes are in tune", () => {
  for (const sampleRate of [44100, 48000]) {
    for (const note of [48, 55, 60, 69, 76, 84]) {
      const measured = measureNote(renderPluck({ freq: midiToFreq(note), sampleRate, ring: 2.5, bright: 0.5 }), sampleRate);
      assert.ok(Math.abs(measured - note) < 0.05, `${noteName(note)} at ${sampleRate} Hz measured ${measured.toFixed(2)}`);
    }
  }
});

test("plucks stay in range and end in silence", () => {
  const { samples } = renderPluck({ freq: 220, sampleRate: 48000, ring: 1, bright: 1 });
  assert.ok(samples.every(v => Math.abs(v) <= 1));
  assert.ok(Math.abs(samples.at(-1)) < 0.001);
});

test("notes have the right names and frequencies", () => {
  assert.equal(noteName(60), "C4");
  assert.equal(noteName(70), "A#4");
  assert.equal(midiToFreq(69), 440);
});

test("scale steps cross octaves in both directions", () => {
  assert.equal(stepToMidi(0, "pentatonic", 60), 60);
  assert.equal(stepToMidi(5, "pentatonic", 60), 72);
  assert.equal(stepToMidi(-1, "pentatonic", 60), 57);
  assert.equal(stepToMidi(-5, "pentatonic", 60), 48);
});

test("longer strings play lower notes, and small wobbles don't change them", () => {
  assert.ok(lengthToStep(0.8, 10) < lengthToStep(0.2, 10));
  const step = lengthToStep(0.5, 10);
  assert.equal(lengthToStep(0.5 + 0.03, 10, step), step);
});
