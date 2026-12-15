// DIM-TES-001 — terrain floors, natural blocks and structures. Every tile is material data.
import { MG_PER_KG } from "./materials";

export const kg = (n: number): number => Math.round(n * MG_PER_KG);

export const F = { NONE: 0, GRASS: 1, SAND: 2, CLAY: 3, WATER: 4, ROCK: 5, DUG: 6, LAKEBED: 7 } as const;
export const B = { NONE: 0, TREE: 1, STONE: 2, IRON: 3, COPPER: 4, WOOD_WALL: 16, PLANK_FLOOR: 17, STONE_WALL: 18, BRICK_WALL: 19, FURNACE: 20, IRON_DOOR: 21 } as const;

export type Comp = [mat: string, mg: number][];

export interface FloorDef { id: number; name: string; comp: Comp; solid: boolean; digTo: number }
export interface BlockDef {
  id: number; name: string; comp: Comp; solid: boolean;
  structure?: { cost: Comp; recoverBps: number; station?: "furnace"; blurb: string };
}

export const FLOORS: Record<number, FloorDef> = {
  [F.GRASS]: { id: F.GRASS, name: "Grassland", comp: [["topsoil", kg(30)]], solid: false, digTo: F.DUG },
  [F.SAND]: { id: F.SAND, name: "Sand", comp: [["sand", kg(30)]], solid: false, digTo: F.DUG },
  [F.CLAY]: { id: F.CLAY, name: "Clay bed", comp: [["clay", kg(30)]], solid: false, digTo: F.DUG },
  [F.WATER]: { id: F.WATER, name: "Water", comp: [["water", kg(40)]], solid: true, digTo: F.LAKEBED },
  [F.ROCK]: { id: F.ROCK, name: "Bedrock floor", comp: [], solid: false, digTo: 0 },
  [F.DUG]: { id: F.DUG, name: "Dug-out ground", comp: [], solid: false, digTo: 0 },
  [F.LAKEBED]: { id: F.LAKEBED, name: "Drained lakebed", comp: [], solid: false, digTo: 0 },
};

export const BLOCKS: Record<number, BlockDef> = {
  [B.TREE]: { id: B.TREE, name: "Tree", comp: [["wood", kg(50)]], solid: true },
  [B.STONE]: { id: B.STONE, name: "Granite block", comp: [["granite", kg(40)]], solid: true },
  [B.IRON]: { id: B.IRON, name: "Iron ore vein", comp: [["iron_ore", kg(40)]], solid: true },
  [B.COPPER]: { id: B.COPPER, name: "Copper ore vein", comp: [["copper_ore", kg(40)]], solid: true },
  [B.WOOD_WALL]: { id: B.WOOD_WALL, name: "Wooden wall", comp: [], solid: true, structure: { cost: [["planks", kg(20)]], recoverBps: 8500, blurb: "A simple plank wall." } },
  [B.PLANK_FLOOR]: { id: B.PLANK_FLOOR, name: "Plank floor", comp: [], solid: false, structure: { cost: [["planks", kg(10)]], recoverBps: 9000, blurb: "A walkable wooden floor." } },
  [B.STONE_WALL]: { id: B.STONE_WALL, name: "Stone wall", comp: [], solid: true, structure: { cost: [["granite", kg(40)]], recoverBps: 9000, blurb: "A sturdy granite wall." } },
  [B.BRICK_WALL]: { id: B.BRICK_WALL, name: "Brick wall", comp: [], solid: true, structure: { cost: [["brick", kg(24)]], recoverBps: 7000, blurb: "Fired-clay brickwork." } },
  [B.FURNACE]: { id: B.FURNACE, name: "Stone furnace", comp: [], solid: true, structure: { cost: [["granite", kg(80)]], recoverBps: 8500, blurb: "Lets you fire bricks and smelt metal nearby." } },
  [B.IRON_DOOR]: { id: B.IRON_DOOR, name: "Iron-bound door", comp: [], solid: false, structure: { cost: [["planks", kg(10)], ["iron", kg(3)]], recoverBps: 9500, blurb: "A door you can walk through." } },
};

export const STRUCTURE_ORDER = [B.WOOD_WALL, B.PLANK_FLOOR, B.STONE_WALL, B.BRICK_WALL, B.FURNACE, B.IRON_DOOR];
export const isStructure = (b: number): boolean => !!BLOCKS[b]?.structure;
export const isNaturalBlock = (b: number): boolean => !!BLOCKS[b] && !BLOCKS[b]!.structure;
export const blockSolid = (b: number): boolean => (b === 0 ? false : !!BLOCKS[b]?.solid);
export const floorSolid = (f: number): boolean => !!FLOORS[f]?.solid;
