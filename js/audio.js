import { midiToFreq } from "./music.js";

// Karplus-Strong synthesis: a burst of noise circulates in a loop one wavelength long and loses
// its high harmonics on every pass, like a plucked string.
// Returns the samples and the playback rate that puts them exactly in tune.
export function renderPluck({ freq, sampleRate, ring, bright }) {
  // Averaging two neighbours shortens the loop by half a sample.
  const period = Math.max(2, Math.round(sampleRate / freq + 0.5));
  const rate = freq * (period - 0.5) / sampleRate;
  const loop = Float32Array.from({ length: period }, () => Math.random() * 2 - 1);

  const softness = 0.1 + 0.9 * bright;                       // softening the burst makes the tone mellower
  let low = 0, mean = 0, peak = 0;
  for (let i = 0; i < period; i++) { loop[i] = low += softness * (loop[i] - low); mean += low / period; }
  for (let i = 0; i < period; i++) { loop[i] -= mean; peak = Math.max(peak, Math.abs(loop[i])); }   // no thump
  for (let i = 0; i < period; i++) loop[i] /= peak || 1;                                            // even loudness

  const samples = new Float32Array(Math.floor(sampleRate * (ring + 0.2)));
  const decay = 10 ** (-3 * period / sampleRate / ring);
  for (let i = 0, at = 0; i < samples.length; i++) {
    const next = (at + 1) % period;
    samples[i] = loop[at];
    loop[at] = decay * 0.5 * (loop[at] + loop[next]);
    at = next;
  }

  const fade = Math.floor(samples.length * 0.15);            // end without a click
  for (let i = 0; i < fade; i++) samples[samples.length - fade + i] *= 1 - i / fade;
  return { samples, rate };
}

export class Synth {
  #context;
  #output;
  #notes = new Map();   // rendered once per note, then reused
  #settings;

  constructor(settings) { this.#settings = settings; }

  // Browsers only allow sound after a tap or click, so call this from one.
  async start() {
    if (navigator.audioSession) navigator.audioSession.type = "playback";   // iPhone: play even with the silent switch on
    if (!this.#context) {
      this.#context = new (window.AudioContext || window.webkitAudioContext)();
      this.#output = this.#context.createDynamicsCompressor();   // keeps many strings at once from distorting
      this.#output.connect(this.#context.destination);
    }
    await this.#context.resume();
  }

  resume() { if (this.#context && this.#context.state !== "running") this.#context.resume(); }

  // Call after changing the ring time or brightness.
  forgetNotes() { this.#notes.clear(); }

  play(note, velocity) {
    if (!this.#context) return;
    const { buffer, rate } = this.#render(note);
    const source = this.#context.createBufferSource(), gain = this.#context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = this.#settings.volume * velocity;
    source.connect(gain).connect(this.#output);
    source.start();
  }

  #render(note) {
    if (!this.#notes.has(note)) {
      const { sampleRate } = this.#context;
      const { ring, bright } = this.#settings;
      const { samples, rate } = renderPluck({ freq: midiToFreq(note), sampleRate, ring, bright });
      const buffer = this.#context.createBuffer(1, samples.length, sampleRate);
      buffer.getChannelData(0).set(samples);
      this.#notes.set(note, { buffer, rate });
    }
    return this.#notes.get(note);
  }
}
