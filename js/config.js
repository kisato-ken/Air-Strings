// Everything you might want to adjust lives here.

const MEDIAPIPE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
export const MEDIAPIPE_BUNDLE = `${MEDIAPIPE}/vision_bundle.mjs`;
export const MEDIAPIPE_WASM = `${MEDIAPIPE}/wasm`;
export const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";

// The sliders under the picture. `value` is the default.
export const TUNING = {
  pinch:  { group: "hands", label: "Pinch reach", min: 0.2, max: 0.6, step: 0.01, value: 0.32, hint: "Higher: pinches register with fingers further apart" },
  pluck:  { group: "hands", label: "Pluck ease", min: 0, max: 1, step: 0.05, value: 0.7, hint: "Higher: lighter touches count as a pluck" },
  steady: { group: "hands", label: "Steadiness", min: 0, max: 1, step: 0.05, value: 0.5, hint: "Higher: less shaking. Lower: follows your hands faster" },
  range:  { group: "sound", label: "Notes on a string", min: 4, max: 21, step: 1, value: 10, hint: "Fewer: notes are further apart and easier to hit" },
  volume: { group: "sound", label: "Volume", min: 0, max: 1, step: 0.05, value: 0.6, hint: "" },
  ring:   { group: "sound", label: "Ring time", min: 0.5, max: 5, step: 0.25, value: 2.5, hint: "How long low notes keep sounding, in seconds" },
  bright: { group: "sound", label: "Brightness", min: 0, max: 1, step: 0.05, value: 0.5, hint: "Lower: softer, like nylon. Higher: sharper, like steel" },
};

// Lengths are shares of the picture width, times are milliseconds.
export const MIN_LENGTH = 0.12;      // this short or shorter plays the highest note
export const MAX_LENGTH = 0.85;      // this long or longer plays the lowest note
export const DISCARD_LENGTH = 0.11;  // let go of a string shorter than this and it is thrown away
export const GRAB_REACH = 0.10;      // pinch this close to both ends of a hanging string to pick it up
export const MAX_STRINGS = 10;       // the oldest string goes when there are more
export const LOST_MS = 350;          // keep a hand alive this long when tracking loses it for a moment
export const OPEN_MS = 70;           // a pinch must stay open this long to count as letting go
export const REPLUCK_MS = 90;        // a finger can't pluck the same string again sooner than this

export const SCALES = {
  pentatonic: [0, 2, 4, 7, 9],
  minor: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export const defaultSettings = () =>
  Object.fromEntries(Object.entries(TUNING).map(([key, { value }]) => [key, value]));

// ---- saving the sliders in the browser ----
const STORAGE_KEY = "airStrings";

export function loadSettings() {
  const settings = defaultSettings();
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    for (const key in settings) if (Number.isFinite(saved[key])) settings[key] = saved[key];
  } catch { /* storage blocked or damaged: use the defaults */ }
  return settings;
}

export function saveSettings(settings) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)); } catch { /* storage blocked */ }
}

export function forgetSettings() {
  try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage blocked */ }
}
