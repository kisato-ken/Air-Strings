import { LOST_MS, OPEN_MS } from "./config.js";
import { dist, follow } from "./geometry.js";

// MediaPipe's numbering of the 21 points on a hand.
const WRIST = 0, THUMB_TIP = 4, INDEX_KNUCKLE = 5, INDEX_TIP = 8, MIDDLE_KNUCKLE = 9, LITTLE_KNUCKLE = 17;

const dist3d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

// Thumb-index gap as a share of hand size, measured on screen and in 3D. The wider one counts,
// because an open hand seen edge-on can look closed in one of them.
function pinchGap(points, world) {
  const size = Math.max(dist(points[WRIST], points[MIDDLE_KNUCKLE]), dist(points[INDEX_KNUCKLE], points[LITTLE_KNUCKLE]) * 1.3) || 1;
  const onScreen = dist(points[THUMB_TIP], points[INDEX_TIP]) / size;
  const in3d = world ? dist3d(world[THUMB_TIP], world[INDEX_TIP]) / (dist3d(world[WRIST], world[MIDDLE_KNUCKLE]) || 1) : 0;
  return Math.max(onScreen, in3d);
}

// Turns MediaPipe's raw points into hands that keep their identity, with steady positions and clean pinches.
export class HandTracker {
  hands = [];    // { name, wrist, tip, pinchPoint, gap, pinching, seen, seenAt, sides }
  points = [];   // the 21 points of each hand in the last picture, in canvas pixels
  #settings;
  #onEvent;

  constructor(settings, onEvent = () => {}) { this.#settings = settings; this.#onEvent = onEvent; }

  forget() { this.hands = []; this.points = []; }

  update(landmarks, worldLandmarks, { width, height }, now) {
    this.points = landmarks.map(hand => hand.map(p => ({ x: (1 - p.x) * width, y: p.y * height })));   // mirrored
    const matches = this.#match(width);
    this.points.forEach((points, i) => this.#updateHand(matches.get(points), points, worldLandmarks[i], width, now));
    this.hands = this.hands.filter(hand => {
      if (now - hand.seenAt <= LOST_MS) return true;
      this.#onEvent(`${hand.name} left the picture`);
      return false;
    });
  }

  // Pair each hand with the nearest one from the last picture, so it stays the same hand
  // when it crosses the picture or drops out for a moment.
  #match(width) {
    const pairs = this.points.flatMap(points => this.hands.map(hand => ({ points, hand, d: dist(points[WRIST], hand.wrist) })));
    pairs.sort((p, q) => p.d - q.d);
    const matches = new Map();
    for (const hand of this.hands) hand.seen = false;
    for (const { points, hand, d } of pairs) {
      if (d < width * 0.35 && !matches.has(points) && !hand.seen) { matches.set(points, hand); hand.seen = true; }
    }
    return matches;
  }

  #updateHand(hand, points, world, width, now) {
    hand ??= this.#addHand(points, width);
    const smoothing = { width, steady: this.#settings.steady };
    const pinchPoint = midpoint(points[THUMB_TIP], points[INDEX_TIP]);
    hand.seen = true;
    hand.seenAt = now;
    hand.wrist = points[WRIST];
    hand.gap = pinchGap(points, world);
    hand.tip = follow(hand.tip, points[INDEX_TIP], now, smoothing);
    hand.pinchPoint = follow(hand.pinchPoint, pinchPoint, now, smoothing);

    if (!hand.pinching) {
      if (hand.gap >= this.#settings.pinch) return;
      hand.pinching = true;
      hand.openSince = 0;
      hand.pinchPoint = follow(null, pinchPoint, now, smoothing);   // start exactly where the fingers are
      this.#onEvent(`${hand.name}: fingers touch, gap ${hand.gap.toFixed(2)}`);
    } else if (hand.gap < this.#settings.pinch + 0.17) {
      hand.openSince = 0;
    } else {
      hand.openSince ||= now;                                       // ignore a single bad picture
      if (now - hand.openSince < OPEN_MS) return;
      hand.pinching = false;
      this.#onEvent(`${hand.name}: let go, gap ${hand.gap.toFixed(2)}`);
    }
  }

  #addHand(points, width) {
    const [side, other] = points[WRIST].x < width / 2 ? ["Left", "Right"] : ["Right", "Left"];
    const name = this.hands.some(hand => hand.name === side) ? other : side;
    const hand = { name, pinching: false, openSince: 0, sides: new Map() };
    this.hands.push(hand);
    this.#onEvent(`new hand (${name}), 21 points`, "hi");
    return hand;
  }
}
