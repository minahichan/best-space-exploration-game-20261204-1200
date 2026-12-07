// Starlight Surveyor — deterministic random numbers.
//
// One file, one job: a small seeded generator (mulberry32) plus the picking
// helpers the world builder uses, so the same seed always builds the same
// star map and the screenshots are reproducible.

/** A mulberry32 generator: fast, small, and fully deterministic per seed. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a short string (for example a seed word) into a numeric seed. */
export function seedFromString(text) {
  if (!text) return 7;
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A float in [min, max). */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer in [min, max] inclusive. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** One element of an array, picked by the generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

/** A shuffled copy of an array (Fisher-Yates, driven by the generator). */
export function shuffled(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
