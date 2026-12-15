// DIM-TES-001 — material registry. Pure data + integer math. No rendering, no storage.
// Quantities are integers in milligrams (1 g = 1,000 mg, 1 kg = 1,000,000 mg).
// Compositions are integer parts-per-million of chemical ELEMENTS (always summing to 1,000,000),
// so conservation can be checked per constituent element with exact (BigInt) arithmetic.

export const MG_PER_G = 1000;
export const MG_PER_KG = 1_000_000;
export const PPM = 1_000_000;

export type ElementId = "O" | "Si" | "Al" | "Fe" | "Ca" | "C" | "H" | "Cu" | "Na";
export const ELEMENTS: { id: ElementId; name: string }[] = [
  { id: "O", name: "Oxygen" },
  { id: "Si", name: "Silicon" },
  { id: "Al", name: "Aluminium" },
  { id: "Fe", name: "Iron" },
  { id: "Ca", name: "Calcium" },
  { id: "C", name: "Carbon" },
  { id: "H", name: "Hydrogen" },
  { id: "Cu", name: "Copper" },
  { id: "Na", name: "Alkali metals (Na/K)" },
];

export type MaterialClass = "raw" | "processed" | "waste" | "gas";

export interface MaterialDef {
  id: string;
  name: string;
  cls: MaterialClass;
  comp: Partial<Record<ElementId, number>>; // ppm per element, sums to PPM
  refValue: number; // reference valuation, micro-dollars per kg (informational, NOT currency)
  color: string; // UI swatch
}

const M = (id: string, name: string, cls: MaterialClass, comp: MaterialDef["comp"], refValue: number, color: string): MaterialDef => ({ id, name, cls, comp, refValue, color });

const WOOD = { C: 480000, O: 420000, H: 50000, Ca: 20000, Na: 30000 };

export const MATERIAL_LIST: MaterialDef[] = [
  M("granite", "Granite", "raw", { O: 480000, Si: 300000, Al: 80000, Ca: 40000, Fe: 50000, Na: 50000 }, 20000, "#8d8f98"),
  M("iron_ore", "Iron ore", "raw", { Fe: 300000, Si: 250000, Al: 60000, Ca: 40000, O: 350000 }, 90000, "#a4624c"),
  M("copper_ore", "Copper ore", "raw", { Cu: 150000, Si: 300000, Al: 72000, Ca: 48000, O: 430000 }, 140000, "#4f9a78"),
  M("topsoil", "Topsoil", "raw", { O: 440000, Si: 280000, Al: 60000, C: 90000, H: 30000, Ca: 20000, Fe: 30000, Na: 50000 }, 8000, "#6b4a2e"),
  M("sand", "Sand", "raw", { O: 530000, Si: 460000, Fe: 10000 }, 6000, "#dcc98a"),
  M("clay", "Clay", "raw", { Si: 280000, Al: 200000, Fe: 20000, H: 25000, O: 475000 }, 12000, "#b5714f"),
  M("wood", "Wood", "raw", WOOD, 30000, "#8a5a2b"),
  M("water", "Water", "raw", { H: 125000, O: 875000 }, 1000, "#4a8bd6"),
  M("charcoal", "Charcoal", "processed", { C: PPM }, 120000, "#2b2b30"),
  M("iron", "Iron", "processed", { Fe: PPM }, 900000, "#b8c0cc"),
  M("copper", "Copper", "processed", { Cu: PPM }, 2400000, "#d98a4a"),
  M("planks", "Planks", "processed", WOOD, 60000, "#c98f4c"),
  M("brick", "Brick", "processed", { O: 375000, Si: 350000, Al: 250000, Fe: 25000 }, 70000, "#b5503c"),
  M("sawdust", "Sawdust", "waste", WOOD, 2000, "#d8b983"),
  M("slag", "Slag", "waste", { Si: 500000, Al: 120000, Ca: 80000, O: 300000 }, 1000, "#5a5560"),
  M("ash", "Ash", "waste", { Ca: 400000, Na: 600000 }, 1500, "#9a9a9a"),
  M("co2", "Carbon dioxide", "gas", { C: 250000, O: 750000 }, 0, "#bcd0d8"),
  M("oxygen", "Oxygen gas", "gas", { O: PPM }, 0, "#9fd3ff"),
];

export const MATERIALS: Record<string, MaterialDef> = Object.fromEntries(MATERIAL_LIST.map((m) => [m.id, m]));

export function validateMaterials(): string[] {
  const errs: string[] = [];
  for (const m of MATERIAL_LIST) {
    let s = 0;
    for (const v of Object.values(m.comp)) {
      if (!Number.isInteger(v) || (v as number) <= 0) errs.push(`${m.id}: bad ppm`);
      s += v as number;
    }
    if (s !== PPM) errs.push(`${m.id}: composition sums to ${s}, not ${PPM}`);
  }
  return errs;
}

// ---- lots: a resource identity = material + deterministic origin tag ---------------------------
// origin examples: "3,-2" (discovered in chunk 3,-2), "atm" (atmosphere), "r:smelt_iron" (manufactured)
export type LotKey = string;
export const lotKey = (mat: string, origin: string): LotKey => `${mat}#${origin}`;
export const lotMat = (lot: LotKey): string => { const i = lot.indexOf("#"); return i < 0 ? lot : lot.slice(0, i); };
export const lotOrigin = (lot: LotKey): string => lot.slice(lot.indexOf("#") + 1);

/** Exact element masses (scaled by PPM) of a quantity of a material. Use BigInt: no rounding, no overflow. */
export function addElements(into: Map<ElementId, bigint>, mat: string, qty: number, sign = 1): void {
  const def = MATERIALS[mat];
  if (!def) throw new Error(`unknown material ${mat}`);
  const q = BigInt(qty) * BigInt(sign);
  for (const [e, ppm] of Object.entries(def.comp)) {
    const k = e as ElementId;
    into.set(k, (into.get(k) ?? 0n) + q * BigInt(ppm as number));
  }
}

export function elementMg(scaled: bigint): number {
  return Number(scaled / BigInt(PPM)); // display only
}

export function fmtMass(mg: number): string {
  const neg = mg < 0;
  const a = Math.abs(mg);
  let s: string;
  if (a >= 1_000_000_000) s = (a / 1_000_000_000).toFixed(a >= 1e11 ? 0 : 2) + " t";
  else if (a >= MG_PER_KG) s = trim((a / MG_PER_KG).toFixed(3)) + " kg";
  else if (a >= MG_PER_G) s = trim((a / MG_PER_G).toFixed(2)) + " g";
  else s = a + " mg";
  return (neg ? "-" : "") + s;
}
function trim(s: string): string {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

/** micro-dollars → "$12.34" (or finer if small). */
export function fmtUsd(micro: number): string {
  const neg = micro < 0;
  const a = Math.abs(micro);
  const dollars = Math.floor(a / 1_000_000);
  const frac = a % 1_000_000;
  const f = frac === 0 ? "00" : (frac / 10_000 >= 1 && frac % 10_000 === 0 ? String(frac / 10_000).padStart(2, "0") : String(frac).padStart(6, "0").replace(/0+$/, "").padEnd(2, "0"));
  return `${neg ? "-" : ""}$${dollars.toLocaleString("en-US")}.${f}`;
}
