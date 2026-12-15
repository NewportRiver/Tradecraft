// DIM-TES-001 — character identity & attributes (pure data; no rendering).
import { kg } from "./tiles";

export interface Attributes { str: number; dex: number; int: number; end: number; per: number }
export interface Appearance { skin: number; hair: number; hairColor: number; outfit: number }
export interface CharacterProfile {
  charId: string; // permanent, never reused, never derived from the account or the world
  playerId: string; // the account that controls this citizen today (not the world's owner)
  name: string; appearance: Appearance; attrs: Attributes; createdAt: number;
}
export interface CharacterState { charId: string; x: number; y: number; facing: 0 | 1 | 2 | 3 }

export const ATTR_BASE = 5, ATTR_MIN = 3, ATTR_MAX = 10, ATTR_POOL = 10;
export const ATTR_INFO: { id: keyof Attributes; name: string; blurb: string }[] = [
  { id: "str", name: "Strength", blurb: "Carry more material in your bag." },
  { id: "dex", name: "Dexterity", blurb: "Dig and build faster." },
  { id: "end", name: "Endurance", blurb: "Walk faster." },
  { id: "per", name: "Perception", blurb: "Reach further." },
  { id: "int", name: "Intellect", blurb: "Reserved for research in a later milestone." },
];
export const SKIN = ["#f6d5b8", "#e8b98e", "#c98f62", "#a06a42", "#7a4a2e", "#5a3420"];
export const HAIR_COLOR = ["#2a1c14", "#5b3a1f", "#a8742c", "#d8c07a", "#9a3a2a", "#c8ccd4"];
export const OUTFIT = ["#2e5aa8", "#b03a3a", "#3f8f52", "#c99a2a", "#7a4aa8", "#3a3f4a"];
export const HAIR_STYLES = ["Short", "Long", "Cap", "Bald"];

export const randomId = (prefix: string): string => {
  const a = new Uint8Array(6);
  (globalThis.crypto ?? ({ getRandomValues: (x: Uint8Array) => { for (let i = 0; i < x.length; i++) x[i] = Math.floor(Math.random() * 256); return x; } } as Crypto)).getRandomValues(a);
  return prefix + "_" + [...a].map((b) => b.toString(16).padStart(2, "0")).join("");
};

export const capacityMg = (a: Attributes): number => kg(120 + 20 * a.str);
export const digCooldownMs = (a: Attributes): number => Math.max(160, 480 - a.dex * 28);
export const moveSpeed = (a: Attributes): number => 3.2 + a.end * 0.14; // tiles per second
export const reachTiles = (a: Attributes): number => 2.3 + a.per * 0.12;

export function validAttrs(a: Attributes): boolean {
  const v = [a.str, a.dex, a.int, a.end, a.per];
  return v.every((x) => Number.isInteger(x) && x >= ATTR_MIN && x <= ATTR_MAX) && v.reduce((s, x) => s + x, 0) === ATTR_BASE * 5 + ATTR_POOL;
}
