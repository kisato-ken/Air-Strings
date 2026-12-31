import { LOST_MS } from "./config.js";

export const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// Smooths a moving point: hard when it is nearly still, which hides shaking,
// and barely at all when it moves fast, which avoids lag. Pass the last result back in as `last`.
export function follow(last, raw, now, { width, steady }) {
  if (!last || now - last.t > LOST_MS) return { x: raw.x, y: raw.y, raw, t: now, speed: 0 };
  const dt = Math.max(0.001, (now - last.t) / 1000);
  const speed = 0.5 * last.speed + 0.5 * dist(raw, last.raw) / width / dt;   // picture widths per second
  const cutoff = 0.3 + 2 * (1 - steady) + 14 * Math.max(0, speed - 0.12);    // slow drift counts as shaking
  const k = 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
  return { x: last.x + k * (raw.x - last.x), y: last.y + k * (raw.y - last.y), raw, t: now, speed };
}
