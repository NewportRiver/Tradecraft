// @newportriver/simulation-core — public barrel export (zero DOM, zero renderer dependencies).

export * from "./sim/materials";
export * from "./sim/tiles";
export * from "./sim/recipes";
export * from "./sim/ledger";
export * from "./sim/economy";
export * from "./sim/character";
export * from "./sim/worldgen";
export * from "./sim/world";

export * from "./persist/storage";
export * from "./persist/serialize";
export * from "./persist/save";

export * from "./adapters/coordinates";
export * from "./adapters/spatial";
export * from "./tests/selftest";

// Approved M1 DIM financial denomination aliases (strictly preserves GENESIS_MICRO = 100_000_000 & MoneyLedger behavior).
import { GENESIS_MICRO } from "./sim/economy";
export const MICRO_DIM_PER_DIM = 1_000_000;
export const GENESIS_MICRO_DIM = GENESIS_MICRO; // 100,000,000 µDIM (simulated reference value = $100.00)
export const GENESIS_REFERENCE_USD = 100;

