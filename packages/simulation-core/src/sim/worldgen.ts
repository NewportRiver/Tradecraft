// DIM-TES-001 — deterministic procedural generation. Same seed + same GEN_VERSION = same land, forever.
// A saved world records its generator version; changing the generator means adding a NEW version here,
// never editing an old one, so existing worlds never change underneath their players.
import { LotKey, lotKey } from "./materials";
import { B, BLOCKS, F, FLOORS } from "./tiles";

export const GEN_VERSION = 1;
export const CHUNK = 16;
export const CHUNK_TILES = CHUNK * CHUNK;

export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export function hash32(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}
const U = 1 / 4294967296;

function vnoise(seed: number, x: number, y: number, s: number, salt: number): number {
  const gx = Math.floor(x / s), gy = Math.floor(y / s);
  const fx = (x - gx * s) / s, fy = (y - gy * s) / s;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash32(seed + salt, gx, gy) * U, b = hash32(seed + salt, gx + 1, gy) * U;
  const c = hash32(seed + salt, gx, gy + 1) * U, d = hash32(seed + salt, gx + 1, gy + 1) * U;
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** Generator version 1. Returns [floor, block] for a world tile. */
function genTileV1(seed: number, x: number, y: number): [number, number] {
  const r = Math.sqrt(x * x + y * y);
  const r2 = x * x + y * y;
  let e = vnoise(seed, x, y, 56, 1) * 0.5 + vnoise(seed, x, y, 24, 2) * 0.32 + vnoise(seed, x, y, 10, 3) * 0.18;
  e = (e - 0.5) * 1.5 + 0.5; // widen the distribution
  const w = r < 30 ? ((30 - r) / 30) * 0.85 : 0;
  e = e * (1 - w) + 0.5 * w; // gentle meadow around the starting point
  const moist = vnoise(seed, x, y, 36, 4) * 0.7 + vnoise(seed, x, y, 12, 5) * 0.3;
  const h = hash32(seed, x, y) * U;
  const h2 = hash32(seed + 77, x, y) * U;
  if (r2 < 36) return [F.GRASS, B.NONE];
  if (e < 0.33) return [F.WATER, B.NONE];
  if (e < 0.37) return [F.SAND, B.NONE];
  if (e >= 0.7) {
    // mountain: solid granite with ore veins
    const ore = vnoise(seed, x, y, 6, 6), cu = vnoise(seed, x, y, 7, 7);
    if (ore > 0.8 || h < 0.02) return [F.ROCK, B.IRON];
    if (cu > 0.82 || (h > 0.985)) return [F.ROCK, B.COPPER];
    return [F.ROCK, B.STONE];
  }
  // lowland / foothills
  let floor: number = F.GRASS;
  const clayN = vnoise(seed, x, y, 7, 8);
  if (clayN > 0.74 && (e < 0.48 || r < 28)) floor = F.CLAY;
  else if (e < 0.4 && h2 < 0.5) floor = F.SAND;
  if (floor === F.GRASS || floor === F.CLAY) {
    const foothill = e >= 0.6;
    if (foothill) {
      if (h < 0.1) return [floor, B.STONE];
      if (h > 0.985) return [floor, B.IRON];
      if (h > 0.975) return [floor, B.COPPER];
    }
    const forest = moist > 0.52;
    const pTree = moist > 0.6 ? 0.24 : forest ? 0.11 : 0.012;
    if (h < pTree && floor === F.GRASS) return [floor, B.TREE];
    if (r > 8 && r < 34) {
      if (h2 < 0.05 && floor === F.GRASS) return [floor, B.TREE];
      if (h2 > 0.99) return [floor, B.IRON];
      if (h2 > 0.983) return [floor, B.COPPER];
      if (h2 > 0.958) return [floor, B.STONE];
    }
    if (h > 0.992) return [floor, B.STONE];
  }
  return [floor, B.NONE];
}

type Gen = (seed: number, x: number, y: number) => [number, number];
const GENERATORS: Record<number, Gen> = { 1: genTileV1 };

export interface GenChunk { floor: Uint8Array; block: Uint8Array }

export function genChunk(seed: number, genVersion: number, cx: number, cy: number): GenChunk {
  const gen = GENERATORS[genVersion];
  if (!gen) throw new Error(`unknown generator version ${genVersion}`);
  const floor = new Uint8Array(CHUNK_TILES), block = new Uint8Array(CHUNK_TILES);
  for (let j = 0; j < CHUNK; j++) {
    for (let i = 0; i < CHUNK; i++) {
      const [f, b] = gen(seed, cx * CHUNK + i, cy * CHUNK + j);
      floor[j * CHUNK + i] = f;
      block[j * CHUNK + i] = b;
    }
  }
  return { floor, block };
}

/** Exact material content of a pristine generated chunk, as lots whose origin is the chunk. */
export function chunkComposition(g: GenChunk, cx: number, cy: number): Map<LotKey, number> {
  const origin = `${cx},${cy}`;
  const out = new Map<LotKey, number>();
  const add = (comp: [string, number][]) => { for (const [m, q] of comp) { const k = lotKey(m, origin); out.set(k, (out.get(k) ?? 0) + q); } };
  for (let i = 0; i < CHUNK_TILES; i++) {
    const f = FLOORS[g.floor[i]!];
    if (f) add(f.comp);
    const bl = g.block[i]!;
    if (bl) { const b = BLOCKS[bl]; if (b) add(b.comp); }
  }
  return out;
}
export const chunkKey = (cx: number, cy: number): string => `${cx},${cy}`;
