# Unified Character & Survival Data Schema (SURVIVAL-R001)

> **DOCUMENT STATUS: PRELIMINARY RESEARCH DRAFT (v0.1 — Proposed Future Schema; Not Yet Implemented in `@newportriver/simulation-core`)**  
> **Developer:** Newport River Company  
> **Invariant Rule:** Zero parallel inventory, economy, or world-state systems. Every survival mechanic extends Dimensius's existing `CharacterProfile`, `Ledger` (`inv:<charId>`, `struct:<chunk>`, `waste:world`, `env:atmosphere`), and `MoneyLedger` (`µDIM`) inside pure TypeScript Layer 3.

---

## 1. Exact Integer Accounting Rules for Survival State

* **No Floats for Persistent State**: All vitals, hydration, nutrition, stamina, fatigue, thermal metrics, durability, and status timers use **integer fixed-point scales** (`permille` `0..1000`, `millidegrees C` `mC`, `mg`, `mL`, `mm`, `ms`, `µDIM`) for deterministic serialization and cross-platform replay parity.
* **Law 1 Biological & Thermal Conservation**:
  * Eating food (`massMg`) or drinking water (`volumeMl` = `volumeMl * 1000 mg`) transfers exact elemental mass from `inv:<charId>` to `env:atmosphere` (respiration `co2`/`water` vapor) and `waste:bio` (organic waste/compostable matter) — **0 mg destroyed**.
  * Burning fuel in a `campfire` or `furnace` executes a validated `Recipe` (`wood`/`charcoal` + `oxygen` → `co2` + `ash` + `water` + thermal energy output in `kJ`).
  * Tool durability wear (`durabilityPermille`) tracks physical degradation; scrapping/recycling a worn tool uses exact `BigInt` `recoverBps` splits (`recovered + waste === totalMassMg`).
  * Physical waste (`waste:world`, `waste:bio`, `slag`, `ash`, `sawdust`) is explicitly separated from mathematical remainder buckets (`roundingRemainderMg` / fee clearing), never silently conflated.

---

## 2. Proposed Pure-TS Character Survival Extension (`CharacterSurvivalState`)

Extends existing Dimensius `Character` (`packages/simulation-core/src/sim/character.ts`) without altering historical v1 saves (v1 saves hydrate safe default survival state on opt-in upgrade):

```ts
export type UnitDisplaySystem = "metric" | "imperial";

export type PostureState =
  | "standing"
  | "crouching"
  | "sprinting"
  | "swimming"
  | "submerged"
  | "sleeping"
  | "incapacitated";

export type StatusEffectType =
  | "bleeding"
  | "hypothermia"
  | "hyperthermia"
  | "dehydration"
  | "starvation"
  | "exhaustion"
  | "fracture"
  | "waterborne_illness"
  | "sheltered_warmth"
  | "well_fed";

export interface StatusEffectRecord {
  id: string;                 // Deterministic event-scoped ID
  type: StatusEffectType;
  severityPermille: number;   // 1..1000
  startedAtTick: number;
  expiresAtTick: number | null; // null = persists until treated or condition resolved
  sourceCause: string;        // e.g. 'immersion_cold', 'campfire_burn', 'untreated_water'
}

export interface CharacterVitalsInt {
  healthPermille: number;     // 0..1000 (0 = incapacitated; never permadeath by default)
  hungerPermille: number;     // 0..1000 (1000 = full nutrition)
  thirstPermille: number;     // 0..1000 (1000 = full hydration)
  staminaPermille: number;    // 0..1000 (short-term exertion)
  fatiguePermille: number;    // 0..1000 (1000 = fully rested; recovered via shelter rest)
  oxygenPermille: number;     // 0..1000 (depletes when posture === 'submerged')
  bodyTempMilliC: number;     // Normal = 37000 (37.000 °C); <35000 hypothermia, >39000 hyperthermia
  wetnessPermille: number;    // 0..1000 (increases cooling rate in wind/water)
}

export type EquipmentSlot =
  | "head"
  | "torso"
  | "legs"
  | "feet"
  | "hands"
  | "back"
  | "tool_main"
  | "light_offhand";

export interface EquippedItemRef {
  slot: EquipmentSlot;
  itemInstanceId: string;     // References exact physical item held in inv:<charId> (no duplication!)
  materialLotKey: string;     // Underlying Ledger LotKey (e.g. 'iron#r:smelt_iron')
  durabilityPermille: number; // 0..1000
  insulationMilliClo: number; // Thermal resistance (e.g. wool coat = 1500 mClo)
  waterproofPermille: number; // 0..1000 rain/splash resistance
  carryBonusMg: number;       // Backpack mass capacity bonus (e.g. +15_000_000 mg = +15 kg)
  carryBonusMl: number;       // Backpack volume capacity bonus (e.g. +25_000 mL = +25 L)
}

export interface CharacterSurvivalState {
  schemaVersion: 2;
  charId: string;             // Permanent Dimensius chr_* ID (derived from verified Auth UID)
  vitals: CharacterVitalsInt;
  posture: PostureState;
  activeEffects: StatusEffectRecord[];
  equipment: Partial<Record<EquipmentSlot, EquippedItemRef>>;
  carryVolumeCapMl: number;   // Derived from base torso + equipped pack (complementing Dimensius carryCapMg)
  usedVolumeMl: number;       // Authoritatively recomputed from inv:<charId> lots
  respawnBind: {
    regionId: string;
    structureId: string | null; // Bound bed/shelter UUID, or null = regional sanctuary clinic
    xMm: number;
    yMm: number;
    zMm: number;
  };
  offlineProtection: {
    inSanctuary: boolean;
    lastActiveTick: number;
    protectedOffline: boolean;  // True after grace period; pauses lethal decay & blocks PvP
  };
  unitPreference: UnitDisplaySystem; // Display-only toggle (resolves DIM-M1-003)
  professionXp: Record<string, number>; // Optional non-linear profession specialization XP (adapted from Ref A)
}
```

---

## 3. Physical Tool, Consumable & Station Schemas (Unified with `Ledger`)

```ts
export interface ConsumableSpec {
  materialId: string;         // Must exist in MATERIAL_LIST with 1,000,000 ppm elemental sum
  servingMassMg: number;      // Exact mg transferred out of inv:<charId>
  hungerGainPermille: number;
  thirstGainPermille: number;
  fatigueGainPermille: number;
  hydrationSafety: "potable" | "untreated_river" | "contaminated";
  metabolicOutputs: Array<{
    account: "env:atmosphere" | "waste:bio";
    materialId: string;       // Element-balanced biological byproducts (Law 1)
    massMg: number;
  }>;
}

export interface ToolSpec {
  itemId: string;             // e.g. 'stone_axe', 'iron_pickaxe', 'wood_shovel', 'iron_bucket'
  toolTags: Array<"axe" | "pickaxe" | "shovel" | "bucket" | "hammer" | "knife" | "medical">;
  maxDurabilityPermille: 1000;
  wearPerActionPermille: number;
  harvestRateMultiplierPpm: number; // 1_000_000 = 1.0x; iron tool > stone tool
  staminaCostPermille: number;
  craftRecipeId: string;      // Validated element-conserving Recipe
  scrapRecoverBps: number;    // Exact BigInt recoverBps when dismantled/recycled
}

export interface HeatSourceState {
  structureId: string;        // Persistent UUID in SpatialIndex3D (campfire, hearth, furnace)
  lit: boolean;
  fuelLotKey: string | null;
  remainingFuelMg: number;
  heatRadiusMm: number;       // e.g. 4500 mm (4.5 m)
  tempDeltaMilliC: number;    // e.g. +18000 mC (+18 °C at 1 m, quadratic falloff)
  burnRateMgPerSec: number;   // Consumes fuel + env:atmosphere oxygen -> co2 + ash each tick
}

export interface RegionalEnvironmentState {
  regionId: string;
  worldTimeMs: number;        // Persistent monotonic clock (NEVER skipped by bed sleep)
  dayPhasePermille: number;   // 0..999 (0 = midnight, 500 = solar noon)
  ambientTempMilliC: number;  // Regional seasonal + diurnal temperature
  windSpeedMmPerSec: number;
  precipitationPermille: number; // 0 = dry, 1000 = heavy storm
  sanctuaryBounds: Array<{
    zoneId: string;
    name: string;
    minXMm: number; maxXMm: number;
    minYMm: number; maxYMm: number;
    pvpAllowed: false;
    offlineRaidAllowed: false;
    decayMultiplierPpm: number; // e.g. 250_000 (0.25x in sanctuary inn)
  }>;
}
```

---

## 4. Compatibility with Existing M1 / M2 Schemas
* **Zero Duplicate Ledgers**: Inventory items, tools, clothing, food, water, and storage locker contents all live inside Dimensius's existing `Ledger` accounts (`inv:<charId>`, `box:<structureId>`, `struct:<chunk>`, `terrain:<chunk>`, `waste:world`, `waste:bio`, `env:atmosphere`).
* **Zero Duplicate Economies**: Wages, trading posts, hauling contracts, parcel taxes, and shop sales all settle strictly inside `MoneyLedger` (`µDIM`, protected `100,000,000 µDIM` `treasury:genesis`, zero real-money/crypto settlement).
* **Perspective-Neutral**: Both Phaser 2D and Three.js 3D read the exact same `CharacterSurvivalState`, `HeatSourceState`, and `RegionalEnvironmentState` snapshots via Layer 2 adapters.
