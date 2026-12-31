import { DISCARD_LENGTH, GRAB_REACH, MAX_STRINGS, REPLUCK_MS } from "./config.js";
import { dist } from "./geometry.js";
import { lengthToStep, noteName } from "./music.js";

// The rules of the instrument: making, stretching, hanging, picking up and plucking strings.
// A string is { a, b, note, step, pluckedAt, strength }, with ends a and b in canvas pixels.
export class StringSet {
  held = null;    // the string between two pinches
  hanging = [];   // strings left in the air
  #grip = [];     // the two hands holding `held`, at ends a and b
  #settings;
  #noteForStep;
  #onPluck;
  #onEvent;

  constructor(settings, { noteForStep, onPluck = () => {}, onEvent = () => {} }) {
    this.#settings = settings;
    this.#noteForStep = noteForStep;
    this.#onPluck = onPluck;
    this.#onEvent = onEvent;
  }

  get count() { return this.hanging.length + (this.held ? 1 : 0); }
  get latest() { return this.held || this.hanging.at(-1); }

  update(hands, width, now) {
    this.#updateHeld(hands, width, now);
    this.#updatePlucks(hands, width, now);
  }

  pluck(string, strength, now) {
    string.pluckedAt = now;
    string.strength = strength;
    this.#onPluck(string.note, strength);
  }

  clear() { this.hanging = []; this.#onEvent("strings cleared"); }

  // Keep strings in place when the picture changes shape, such as when a phone is turned.
  rescale(from, to) {
    if (this.held) this.#release(from.width);
    const move = p => ({ x: p.x * to.width / from.width, y: p.y * to.height / from.height });
    for (const string of this.hanging) { string.a = move(string.a); string.b = move(string.b); }
  }

  #updateHeld(hands, width, now) {
    if (!this.held) {
      const pinching = hands.filter(hand => hand.seen && hand.pinching);
      if (pinching.length === 2) this.#pickUp(pinching, width) || this.#make(pinching, width, now);
      return;
    }
    if (this.#grip.some(hand => !hands.includes(hand) || !hand.pinching)) return this.#release(width);
    // Hold still while a hand is hidden or letting go, so the note doesn't bend.
    if (this.#grip.some(hand => !hand.seen || hand.gap > this.#settings.pinch + 0.07)) return;

    const string = this.held;
    [string.a, string.b] = this.#grip.map(hand => hand.pinchPoint);
    const step = lengthToStep(dist(string.a, string.b) / width, this.#settings.range, string.step);
    if (step === string.step) return;
    string.step = step;
    string.note = this.#noteForStep(step);
    this.pluck(string, 0.7, now);   // stretching onto a new note plucks it
  }

  #make(grip, width, now) {
    const [a, b] = grip.map(hand => hand.pinchPoint);
    const step = lengthToStep(dist(a, b) / width, this.#settings.range);
    this.held = { a, b, step, note: this.#noteForStep(step), pluckedAt: 0, strength: 0 };
    this.#grip = grip;
    this.#onEvent("string made", "hi");
    this.pluck(this.held, 1, now);
  }

  #pickUp([first, second], width) {
    const near = (hand, end) => dist(hand.pinchPoint, end) < GRAB_REACH * width;
    for (const string of this.hanging) {
      const straight = near(first, string.a) && near(second, string.b);
      const crossed = near(second, string.a) && near(first, string.b);
      if (!straight && !crossed) continue;
      this.hanging = this.hanging.filter(other => other !== string);
      this.held = string;
      this.#grip = straight ? [first, second] : [second, first];
      this.#onEvent("string picked up", "hi");
      return true;
    }
    return false;
  }

  #release(width) {
    if (dist(this.held.a, this.held.b) < DISCARD_LENGTH * width) this.#onEvent("string thrown away");
    else {
      this.hanging.push(this.held);
      if (this.hanging.length > MAX_STRINGS) this.hanging.shift();
      this.#onEvent("string left hanging", "hi");
    }
    this.held = null;
    this.#grip = [];
  }

  // A free index finger plucks a hanging string when it passes from one side to the other.
  #updatePlucks(hands, width, now) {
    const touch = (0.016 - 0.014 * this.#settings.pluck) * width;   // how far past the string counts
    for (const hand of hands) {
      if (!hand.seen) continue;
      if (hand.pinching) { hand.sides.clear(); continue; }
      for (const string of this.hanging) {
        const { a, b } = string, length = dist(a, b) || 1;
        const ux = (b.x - a.x) / length, uy = (b.y - a.y) / length;
        const dx = hand.tip.x - a.x, dy = hand.tip.y - a.y;
        const off = dx * uy - dy * ux;               // signed distance from the string's line
        const along = (dx * ux + dy * uy) / length;  // 0 at one end, 1 at the other
        if (Math.abs(off) < touch) continue;

        const before = hand.sides.get(string);
        hand.sides.set(string, { off, along, t: now });
        if (!before || before.off * off > 0) continue;
        const crossing = before.along + (along - before.along) * before.off / (before.off - off);
        if (crossing < 0.02 || crossing > 0.98) continue;            // passed beside the string, not through it
        if (now - string.pluckedAt < REPLUCK_MS) continue;

        const speed = Math.abs(off - before.off) / width / Math.max(0.001, (now - before.t) / 1000);
        this.pluck(string, Math.min(1, 0.35 + speed * 0.4), now);    // a faster sweep is louder
        this.#onEvent(`${hand.name} plucked ${noteName(string.note)}`, "hi");
      }
    }
  }
}
