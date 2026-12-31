import { MAX_LENGTH, MIN_LENGTH, SCALES } from "./config.js";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

// Notes are MIDI numbers: 60 is middle C, and each semitone is 1.
export const midiToFreq = note => 440 * 2 ** ((note - 69) / 12);
export const noteName = note => `${NAMES[note % 12]}${Math.floor(note / 12) - 1}`;

export function stepToMidi(step, scaleName, root) {
  const scale = SCALES[scaleName];
  const octave = Math.floor(step / scale.length);
  return root + 12 * octave + scale[step - octave * scale.length];
}

// A longer string gives a lower note, like a real one. `length` is a share of the picture width.
export function lengthToStep(length, range, current) {
  const t = Math.min(1, Math.max(0, (length - MIN_LENGTH) / (MAX_LENGTH - MIN_LENGTH)));
  const position = (1 - t) * range - 4;
  // Stay on the current note until clearly past the halfway point, so a shaky hand doesn't trill.
  return current !== undefined && Math.abs(position - current) < 0.7 ? current : Math.round(position);
}
