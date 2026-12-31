import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { defaultSettings } from "../js/config.js";
import { HandTracker } from "../js/hands.js";
import { StringSet } from "../js/strings.js";

const PICTURE = { width: 1280, height: 720 };
const CLOSED = 0.01, OPEN = 0.1;
let tracker, strings, plucks, now;

beforeEach(() => {
  const settings = defaultSettings();
  plucks = [];
  now = 1000;
  tracker = new HandTracker(settings);
  strings = new StringSet(settings, { noteForStep: step => 60 + step, onPluck: note => plucks.push(note) });
});

// A simple hand with its index fingertip at (x, y), as the player sees it. MediaPipe's x is mirrored.
function hand(x, y, gap) {
  const points = Array.from({ length: 21 }, () => ({ x: 1 - x, y: y + 0.12, z: 0 }));
  points[0].y = y + 0.3;
  points[9].y = y + 0.1;
  points[8].y = y;
  points[4] = { x: 1 - x + gap, y, z: 0 };
  return points;
}

// Shows pictures at 25 per second and returns how many plucks they caused.
function show(...pictures) {
  const before = plucks.length;
  for (const hands of pictures) {
    now += 40;
    tracker.update(hands, [], PICTURE, now);
    strings.update(tracker.hands, PICTURE.width, now);
  }
  return plucks.length - before;
}

const repeat = (picture, times) => Array(times).fill(picture);
const both = (left, right, y, gap) => [hand(left, y, gap), hand(right, y, gap)];
const away = () => show(...repeat([], 12));
const sweep = (x, from, to, frames, gap = OPEN) =>
  Array.from({ length: frames }, (_, i) => [hand(x, from + (to - from) * i / (frames - 1), gap)]);

function hangString() {
  show(...repeat(both(0.25, 0.75, 0.4, CLOSED), 10), ...repeat(both(0.25, 0.75, 0.4, OPEN), 5));
  away();
}

test("pinching with both hands makes a string and plays it once", () => {
  assert.equal(show(...repeat(both(0.25, 0.75, 0.4, CLOSED), 20)), 1);
  assert.ok(strings.held);
});

test("one pinch or open hands make nothing", () => {
  show(...repeat([hand(0.25, 0.4, CLOSED), hand(0.75, 0.4, OPEN)], 10));
  show(...repeat(both(0.25, 0.75, 0.4, OPEN), 10));
  assert.equal(strings.count, 0);
});

test("a held string survives a bad picture and a hand lost for a moment", () => {
  show(...repeat(both(0.25, 0.75, 0.4, CLOSED), 10));
  const { held } = strings;
  const plucked = show(
    [hand(0.25, 0.4, OPEN), hand(0.75, 0.4, CLOSED)], ...repeat(both(0.25, 0.75, 0.4, CLOSED), 5),
    ...repeat([hand(0.25, 0.4, CLOSED)], 6), ...repeat(both(0.25, 0.75, 0.4, CLOSED), 5),
  );
  assert.equal(plucked, 0);
  assert.equal(strings.held, held);
});

test("letting go leaves the string hanging without a sound", () => {
  show(...repeat(both(0.25, 0.75, 0.4, CLOSED), 10));
  assert.equal(show(...repeat(both(0.25, 0.75, 0.4, OPEN), 5)), 0);
  assert.equal(strings.held, null);
  assert.equal(strings.hanging.length, 1);
});

test("pulling apart plays lower notes", () => {
  show(...Array.from({ length: 60 }, (_, i) => both(0.4 - i * 0.005, 0.6 + i * 0.005, 0.4, CLOSED)));
  assert.ok(plucks.length > 3);
  assert.deepEqual(plucks, [...plucks].sort((p, q) => q - p));
});

test("sweeping a finger through plucks once, slow or fast", () => {
  hangString();
  assert.equal(show(...sweep(0.5, 0.2, 0.6, 20)), 1);
  away();
  assert.equal(show(...sweep(0.5, 0.2, 0.6, 3)), 1);
});

test("one sweep plucks every string it crosses", () => {
  hangString();
  show(...repeat(both(0.3, 0.7, 0.6, CLOSED), 10), ...repeat(both(0.3, 0.7, 0.6, OPEN), 5));
  away();
  assert.equal(show(...sweep(0.5, 0.2, 0.8, 16)), 2);
});

test("resting on a string, passing beside it or pinching through it is silent", () => {
  hangString();
  assert.equal(show(...Array.from({ length: 40 }, (_, i) => [hand(0.5, i % 2 ? 0.402 : 0.398, OPEN)])), 0);
  away();
  assert.equal(show(...sweep(0.9, 0.2, 0.6, 10)), 0);
  away();
  assert.equal(show(...sweep(0.5, 0.2, 0.6, 10, CLOSED)), 0);
});

test("a hanging string can be picked up and thrown away", () => {
  hangString();
  const [string] = strings.hanging;
  assert.equal(show(...repeat(both(0.28, 0.72, 0.42, CLOSED), 3)), 0);
  assert.equal(strings.held, string);
  show(...repeat(both(0.47, 0.53, 0.42, CLOSED), 15), ...repeat(both(0.47, 0.53, 0.42, OPEN), 5));
  assert.equal(strings.count, 0);
});

test("turning the phone keeps strings in the same place in the picture", () => {
  hangString();
  const [{ a }] = strings.hanging, before = { x: a.x / 1280, y: a.y / 720 };
  strings.rescale(PICTURE, { width: 540, height: 960 });
  const [{ a: after }] = strings.hanging;
  assert.ok(Math.abs(after.x / 540 - before.x) < 1e-9 && Math.abs(after.y / 960 - before.y) < 1e-9);
});
