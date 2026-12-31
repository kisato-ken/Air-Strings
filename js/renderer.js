import { GRAB_REACH } from "./config.js";
import { dist } from "./geometry.js";
import { midiToFreq, noteName } from "./music.js";

const HAND_LINKS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const CIRCLE = Math.PI * 2;

// Low notes glow indigo, high notes pale periwinkle.
function glow(note, alpha) {
  const t = Math.min(1, Math.max(0, (note - 48) / 32));
  const mix = (low, high) => Math.round(low + (high - low) * t);
  return `rgba(${mix(82, 200)},${mix(102, 214)},${mix(235, 255)},${alpha})`;
}

export class Renderer {
  #canvas;
  #ctx;
  #scale = 1;

  constructor(canvas) { this.#canvas = canvas; this.#ctx = canvas.getContext("2d"); }

  // Lines and note names should look the same size on any screen, whatever the camera's resolution.
  fit(box, zoom = 1) {
    const pixels = Math.max(this.#canvas.width / box.width, this.#canvas.height / box.height);
    this.#scale = Math.min(4, pixels / 1.25 * zoom);
  }

  draw({ video, tracker, strings, showHands, now }) {
    this.#drawRoom(video);
    if (showHands) tracker.points.forEach(points => this.#drawHand(points));
    const reach = GRAB_REACH * this.#canvas.width;
    for (const string of strings.hanging) {
      const inReach = end => !strings.held && tracker.hands.some(hand => hand.seen && dist(hand.pinchPoint, end) < reach);
      this.#drawString(string, now, { inReach });
    }
    if (strings.held) this.#drawString(strings.held, now, { held: true });
    if (strings.hanging.length) tracker.hands.filter(hand => hand.seen && !hand.pinching).forEach(hand => this.#drawFinger(hand.tip));
  }

  drawDemo(strings, now) {
    this.#ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    for (const string of strings) this.#drawString(string, now, { label: false });
  }

  #drawRoom(video) {
    const ctx = this.#ctx, { width, height } = this.#canvas;
    ctx.save();
    ctx.translate(width, 0);
    ctx.scale(-1, 1);   // mirror
    ctx.drawImage(video, 0, 0, width, height);
    ctx.restore();
    ctx.fillStyle = "rgba(23,23,33,.3)";   // dim the room so the strings glow
    ctx.fillRect(0, 0, width, height);
  }

  #drawHand(points) {
    const ctx = this.#ctx, radius = 3 * this.#scale;
    ctx.lineWidth = 2 * this.#scale;
    ctx.strokeStyle = "rgba(156,180,232,.6)";
    ctx.beginPath();
    for (const [i, j] of HAND_LINKS) { ctx.moveTo(points[i].x, points[i].y); ctx.lineTo(points[j].x, points[j].y); }
    ctx.stroke();
    ctx.fillStyle = "#ededf3";
    ctx.beginPath();
    for (const { x, y } of points) { ctx.moveTo(x + radius, y); ctx.arc(x, y, radius, 0, CIRCLE); }
    ctx.fill();
  }

  // A ring marks a fingertip that can pluck.
  #drawFinger({ x, y }) {
    const ctx = this.#ctx;
    ctx.strokeStyle = "#ededf3";
    ctx.lineWidth = 2.5 * this.#scale;
    ctx.beginPath();
    ctx.arc(x, y, 12 * this.#scale, 0, CIRCLE);
    ctx.stroke();
  }

  #drawString({ a, b, note, pluckedAt, strength }, now, { held = false, label = true, inReach = () => false } = {}) {
    const ctx = this.#ctx, scale = this.#scale;
    const age = Math.max(0, now - pluckedAt) / 1000;
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const length = dist(a, b) || 1;

    // The middle swings from side to side, and the swing dies away.
    const swing = 36 * scale * strength * Math.exp(-age * 3) * Math.sin(age * Math.min(midiToFreq(note), 400) * 0.25);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(middle.x - (b.y - a.y) / length * swing, middle.y + (b.x - a.x) / length * swing, b.x, b.y);

    // Stacked faint lines look like a blur and are much cheaper to draw.
    const lit = Math.min(1, (held ? 0.5 : 0.25) + strength * Math.exp(-age * 2));
    ctx.lineCap = "round";
    for (const [width, alpha] of [[34, 0.16], [18, 0.3], [9, 0.6]]) {
      ctx.strokeStyle = glow(note, alpha * lit);
      ctx.lineWidth = width * scale;
      ctx.stroke();
    }
    ctx.strokeStyle = "#f6f7ff";
    ctx.lineWidth = Math.max(2, 5 - (note - 48) / 10) * scale;   // low strings are thicker
    ctx.stroke();

    // An end grows when a hand is close enough to pick it up.
    ctx.fillStyle = "#ededf3";
    for (const end of [a, b]) {
      ctx.beginPath();
      ctx.arc(end.x, end.y, (inReach(end) ? 14 : 7) * scale, 0, CIRCLE);
      ctx.fill();
    }

    if (!label) return;
    ctx.font = `480 ${28 * scale}px Inter, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.lineWidth = 6 * scale;
    ctx.strokeStyle = "rgba(23,23,33,.6)";
    ctx.strokeText(noteName(note), middle.x, middle.y - 26 * scale);
    ctx.fillText(noteName(note), middle.x, middle.y - 26 * scale);
  }
}
