// A seeded random source and the value noise the terrain is built from: the same seed always lays out
// the same island, so a screenshot repeats exactly what a player sees.

/** Mulberry32: small, fast, good enough, and identical on every run for a seed. */
export function createRandom(seed) {
  let state = seed >>> 0 || 1;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random helper bound to one source: floats, integers, picks and weights. */
export function helpers(random) {
  const between = (low, high) => low + random() * (high - low);
  const int = (low, high) => Math.floor(between(low, high + 1));
  const pick = (list) => list[Math.floor(random() * list.length) % list.length];
  const chance = (p) => random() < p;
  return { random, between, int, pick, chance };
}

/** A lattice of random values with smooth interpolation, for terrain that looks grown, not sprinkled. */
export function createNoise(random, size = 256) {
  const lattice = new Float32Array(size * size);
  for (let index = 0; index < lattice.length; index += 1) lattice[index] = random();
  const at = (x, y) => lattice[(((y % size) + size) % size) * size + (((x % size) + size) % size)];
  const smooth = (t) => t * t * (3 - 2 * t);
  function noise(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = smooth(x - x0);
    const fy = smooth(y - y0);
    const a = at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx;
    const b = at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx;
    return a * (1 - fy) + b * fy;
  }
  /** Layered noise: the broad shape first, then the detail that keeps a hillside from looking flat. */
  return function fbm(x, y, octaves = 4) {
    let value = 0;
    let amplitude = 0.5;
    let frequency = 1;
    let total = 0;
    for (let octave = 0; octave < octaves; octave += 1) {
      value += noise(x * frequency, y * frequency) * amplitude;
      total += amplitude;
      amplitude *= 0.5;
      frequency *= 2.03;
    }
    return value / total;
  };
}

/** A hash of two integers into 0..1, for the tiny variations a tile needs without a stored table. */
export function tileHash(x, y) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
