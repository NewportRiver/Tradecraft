// DIM-TES-001 — recipes. Every recipe declares inputs, products, byproducts, waste and emissions.
// Each must balance exactly per chemical element; validateRecipe() proves it with integer math.
import { ELEMENTS, ElementId, MATERIALS, addElements } from "./materials";
import { kg } from "./tiles";

export type Source = "inv" | "waste" | "atm";
export type Sink = "inv" | "waste" | "atm";
export interface RecipeIn { mat: string; mg: number; from: Source }
export interface RecipeOut { mat: string; mg: number; to: Sink; role: "product" | "byproduct" | "waste" | "emission" }
export interface Recipe {
  id: string; name: string; blurb: string; kind: "crafting" | "recycling";
  station?: "furnace"; inputs: RecipeIn[]; outputs: RecipeOut[];
}

const I = (mat: string, k: number, from: Source = "inv"): RecipeIn => ({ mat, mg: kg(k), from });
const O = (mat: string, k: number, to: Sink, role: RecipeOut["role"]): RecipeOut => ({ mat, mg: kg(k), to, role });

export const RECIPES: Recipe[] = [
  { id: "saw_planks", name: "Saw planks", blurb: "Cut logs into planks. Offcuts become sawdust.", kind: "crafting",
    inputs: [I("wood", 10)], outputs: [O("planks", 9, "inv", "product"), O("sawdust", 1, "waste", "waste")] },
  { id: "burn_charcoal", name: "Burn charcoal", blurb: "Smoulder wood into charcoal. Smoke and ash are released.", kind: "crafting",
    inputs: [I("wood", 10), I("oxygen", 4.7, "atm")],
    outputs: [O("charcoal", 3, "inv", "product"), O("water", 4, "atm", "emission"), O("co2", 7.2, "atm", "emission"), O("ash", 0.5, "waste", "waste")] },
  { id: "fire_brick", name: "Fire bricks", blurb: "Bake clay hard in a furnace.", kind: "crafting", station: "furnace",
    inputs: [I("clay", 10), I("charcoal", 1), I("oxygen", 3, "atm")],
    outputs: [O("brick", 8, "inv", "product"), O("water", 2, "atm", "emission"), O("co2", 4, "atm", "emission")] },
  { id: "smelt_iron", name: "Smelt iron", blurb: "Melt iron out of its ore. Slag is left over.", kind: "crafting", station: "furnace",
    inputs: [I("iron_ore", 10), I("charcoal", 1), I("oxygen", 1, "atm")],
    outputs: [O("iron", 3, "inv", "product"), O("slag", 5, "waste", "waste"), O("co2", 4, "atm", "emission")] },
  { id: "smelt_copper", name: "Smelt copper", blurb: "Melt copper out of its ore. Slag is left over.", kind: "crafting", station: "furnace",
    inputs: [I("copper_ore", 10), I("charcoal", 1), I("oxygen", 0.5, "atm")],
    outputs: [O("copper", 1.5, "inv", "product"), O("slag", 6, "waste", "waste"), O("co2", 4, "atm", "emission")] },
  { id: "press_sawdust", name: "Press sawdust boards", blurb: "Recycle sawdust from the waste heap back into planks.", kind: "recycling",
    inputs: [I("sawdust", 10, "waste")], outputs: [O("planks", 8, "inv", "product"), O("sawdust", 2, "waste", "waste")] },
];
export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

/** Returns a list of problems (empty = the recipe is valid and exactly balanced per element). */
export function validateRecipe(r: Recipe): string[] {
  const errs: string[] = [];
  if (!r.inputs.length) errs.push("no inputs");
  if (!r.outputs.some((o) => o.role === "product")) errs.push("no product");
  const a = new Map<ElementId, bigint>(), b = new Map<ElementId, bigint>();
  for (const i of r.inputs) { if (!MATERIALS[i.mat] || !Number.isInteger(i.mg) || i.mg <= 0) errs.push(`bad input ${i.mat}`); else addElements(a, i.mat, i.mg); }
  for (const o of r.outputs) { if (!MATERIALS[o.mat] || !Number.isInteger(o.mg) || o.mg <= 0) errs.push(`bad output ${o.mat}`); else addElements(b, o.mat, o.mg); }
  for (const e of ELEMENTS) if ((a.get(e.id) ?? 0n) !== (b.get(e.id) ?? 0n)) errs.push(`${e.id} unbalanced`);
  return errs;
}
