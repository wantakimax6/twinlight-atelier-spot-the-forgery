// Deterministic seeded randomness for Twinlight Atelier.
// Every scene, forgery mutation and daily level is reproducible from its seed,
// so the original/forgery pair a player sees is exactly the pair the self-test
// verified, on every machine, with no network and no stored artwork.

export function hashSeed(text) {
  // FNV-1a over the string, finished with a xorshift avalanche.
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b);
  h ^= h >>> 16;
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed) {
    this.next = mulberry32(typeof seed === 'string' ? hashSeed(seed) : seed);
  }
  float() { return this.next(); }
  range(lo, hi) { return lo + this.next() * (hi - lo); }
  int(lo, hi) { return Math.floor(this.range(lo, hi + 1)); }
  chance(p) { return this.next() < p; }
  pick(list) { return list[Math.floor(this.next() * list.length) % list.length]; }
  shuffle(list) {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  // Pick `count` distinct items, or fewer if the list is shorter.
  sample(list, count) { return this.shuffle(list).slice(0, count); }
  sign() { return this.next() < 0.5 ? -1 : 1; }
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }

// A tiny deterministic detail stream for one painted element: brick courses,
// star twinkles, wave crests. Seeded per element so repaints never flicker.
export function detailRng(seed) { return new Rng((seed * 2654435761) >>> 0); }
