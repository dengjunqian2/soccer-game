// Grand Soccer — seeded RNG. Every random choice in the game comes from here,
// so the same seed + the same inputs always produce the same match.

/** mulberry32: a small, fast, deterministic PRNG. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A friendly wrapper around mulberry32. */
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    /** Float in [a, b). */
    range(a, b) { return a + next() * (b - a); },
    /** Integer in [a, b] inclusive. */
    int(a, b) { return a + Math.floor(next() * (b - a + 1)); },
    /** One element of an array. */
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    /** True with probability p. */
    chance(p) { return next() < p; },
    /** Box-Muller gaussian, mean 0, std 1. */
    gauss() {
      let u = 0, v = 0;
      while (u === 0) u = next();
      while (v === 0) v = next();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    },
  };
}

/** A stable uint32 hash of a string, for deriving seeds from names. */
export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
