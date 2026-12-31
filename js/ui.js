import { TUNING } from "./config.js";

export const $ = id => document.getElementById(id);

// Draws the sliders. `onChange(key)` runs after a setting changes.
export function buildSliders(settings, onChange) {
  document.querySelectorAll("#sliders label").forEach(label => label.remove());
  for (const [key, { group, label: title, min, max, step, hint }] of Object.entries(TUNING)) {
    const label = document.createElement("label");
    label.innerHTML = `${title} <output>${settings[key]}</output>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${settings[key]}">
      ${hint && `<small>${hint}</small>`}`;
    label.querySelector("input").addEventListener("input", event => {
      settings[key] = Number(event.target.value);
      label.querySelector("output").textContent = settings[key];
      onChange(key);
    });
    $(group === "hands" ? "tuneHands" : "tuneSound").append(label);
  }
}

// The tracking readout in the corner of the picture.
export class Panel {
  #element;
  #events = [];
  #drawnAt = 0;

  constructor(element) { this.#element = element; }

  log = (text, style = "") => {
    this.#events.unshift({ text, style });
    this.#events.length = Math.min(this.#events.length, 7);
  };

  draw({ visible, fps, detectMs, hands, stringCount, now }) {
    this.#element.hidden = !visible;
    if (!visible || now - this.#drawnAt < 100) return;   // text doesn't need every frame
    this.#drawnAt = now;
    const seen = hands.filter(hand => hand.seen);
    this.#element.innerHTML = [
      `<div class="row"><span>live tracking</span><span class="hi">${fps.toFixed(0)} fps · ${detectMs.toFixed(0)} ms</span></div>`,
      `<div class="row"><span>hands ${seen.length}</span><span>points ${seen.length * 21}</span><span>strings ${stringCount}</span></div>`,
      ...seen.map(hand => `<div class="row detail"><span>${hand.name} gap</span><span>${hand.gap.toFixed(2)} ${hand.pinching ? "→ pinch" : ""}</span></div>`),
      ...this.#events.map(({ text, style }) => `<div class="detail ${style}">${text}</div>`),
    ].join("");
  }
}

// Turns a start-up error into something the player can act on.
export function explain(error) {
  if (!isSecureContext) return "Browsers only allow the camera on a secure address. Open this page with https:// (or on localhost).";
  if (!navigator.mediaDevices) return "This browser can't use the camera. If you opened a link inside another app, open it in Safari or Chrome instead.";
  switch (error.name) {
    case "NotAllowedError": return "The camera is blocked. Allow it for this site in your browser settings, then try again. If you opened a link inside another app, open it in Safari or Chrome.";
    case "NotFoundError": return "No camera was found on this device.";
    case "NotReadableError": return "Another app is using the camera. Close it, then try again.";
    default: return `Couldn't start: ${error.message}. Check your connection and try again.`;
  }
}
