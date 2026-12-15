# TerraTrade — Dimensius Unified World & Data Schema

> **DOCUMENT STATUS: M1 RECONCILED SCHEMA (v0.3 — At M1 Review Gate)**  
> Reconciled against Dimensius `feature/tesana-milestone-001@3725fc6`, extracted `@newportriver/simulation-core`, and TerraTrade `615ffa4` + M1 baseline hardening.  
> See `SCHEMA_RECONCILIATION.md` for the exact field-by-field mapping between verified M1 v1 structures and proposed M2+ v2 extensions.
>
> **Evidence Tags:**  
> - `[VERIFIED: M1 / DIMENSIUS]` — Active, tested in `@newportriver/simulation-core` (v1 schema).  
> - `[VERIFIED: TERRATRADE]` — Confirmed in TerraTrade source code.  
> - `[APPROVED DECISION]` — Formally approved under Reconciled M0 v0.2 & M1 Authorization.  
> - `[PROPOSED — NOT YET IMPLEMENTED]` — Target v2/M2+ schema extension not yet written into runtime simulation state.

---

## 1. Planetary Geodesy & Canonical Coordinate Schema

`[DOCUMENTED REQUIREMENT]`

### 1.1 Hierarchical World Addressing
Avoids full-planet 1-meter materialization while supporting Newport, NC → Earth-scale **Terra** (`~6,371 km` radius) → solar system (`expansion.md`):

```text
Planet ('terra')
 └── Geographic Region (WGS84 RegionalOrigin, e.g., 'us-nc-newport-river')
      └── Area of Operations (AO — independent physical, simulation, political, sanctuary & economy layers)
           └── Chunk (CHUNK = 16 tiles [APPROVED DECISION]; 32×32 PoC = 2×2 chunks)
                ├── Parcel (ownership & jurisdictional bounds — [PROPOSED — NOT YET IMPLEMENTED])
                ├── TileColumn (1.0 m × 1.0 m horizontal column; v1 flat floor/block [VERIFIED], v2 strata/water [PROPOSED])
                └── Continuous 3D Space (CanonicalCoordMm & SpatialIndex3D [VERIFIED in adapters/coordinates.ts & adapters/spatial.ts])
```

### 1.2 WGS84 Regional Origin & Local ENU Coordinates
```ts
export interface RegionalOrigin {
  planetId: 'terra';
  regionId: string;           // Initial prototype: 'us-nc-newport-river'
  projection: 'ENU_LOCAL_TANGENT' | 'TRANSVERSE_MERCATOR';
  originLatDeg: number;       // Provisional Newport, NC: 34.7868
  originLonDeg: number;       // Provisional Newport, NC: -76.8594
  originElevationM: number;   // 0.0 m Mean Sea Level [UNRESOLVED DECISION: EGM96 vs NAVD88]
  datum: 'WGS84';
}

export interface CanonicalCoord {
  planetId: 'terra';
  regionId: string;
  xMm: number;  // Integer millimeters East (+X) from RegionalOrigin (xM = xMm / 1000)
  yMm: number;  // Integer millimeters North (+Y) from RegionalOrigin (yM = yMm / 1000)
  zMm: number;  // Integer millimeters Elevation (+Z); negative allowed (bathymetry, basements, ore veins)
}
```
* **Orientation (`[APPROVED DECISION]`)**: Clockwise positive yaw where `0° = North (+Y)`, `90° = East (+X)`, `180° = South (-Y)`, `270° = West (-X)` (`yawMillideg ∈ [0..359999]`, verified in `packages/simulation-core/src/adapters/coordinates.ts`).
* **Terrain Grid Mapping**: `tileX = Math.floor(xMm / 1000)`, `tileY = Math.floor(yMm / 1000)`.
* **Legacy Dimensius M1 Interop (`[VERIFIED: M1 / DIMENSIUS]`)**: Dimensius M1 uses `y_dim` increasing Southward (`GEN_VERSION = 1`). When converting legacy M1 worlds via `packages/simulation-core/src/adapters/coordinates.ts`, `y_canonical_tile = -y_dim_tile - 1`, and `GEN_VERSION = 1` remains untouched/immutable for historical save compatibility.

---

## 2. Reconciled Material Catalog, Elemental Chemistry & Base Units

### 2.1 Verified Dimensius Elemental & Material Foundation `[VERIFIED: DIMENSIUS]`
Dimensius (`src/sim/materials.ts`) already defines an exact integer **9-element conservation registry** (`PPM = 1,000,000` per material, validated by `validateMaterials()`):
* **Chemical Elements (`ElementId`)**: `O` (Oxygen), `Si` (Silicon), `Al` (Aluminium), `Fe` (Iron), `Ca` (Calcium), `C` (Carbon), `H` (Hydrogen), `Cu` (Copper), `Na` (Alkali metals Na/K).
* **Existing 18 Verified Materials (`MATERIAL_LIST`)**:
  * **Raw (8)**: `granite`, `iron_ore`, `copper_ore`, `topsoil`, `sand`, `clay`, `wood`, `water`.
  * **Processed (5)**: `charcoal`, `iron`, `copper`, `planks`, `brick`.
  * **Waste (3)**: `sawdust`, `slag`, `ash`.
  * **Gas / Atmosphere (2)**: `co2`, `oxygen`.
* **Lot Origin Identity (`LotKey`)**: `${materialId}#${origin}` (e.g., `granite#3,-2`, `iron#r:smelt_iron`, `oxygen#atm`).
* **Existing 6 Element-Balanced Recipes (`src/sim/recipes.ts`)**: `saw_planks`, `burn_charcoal`, `fire_brick`, `smelt_iron`, `smelt_copper`, `press_sawdust` — explicitly balancing `inv`, `waste`, and `env:atmosphere` (`oxygen`, `co2`, `water`).

### 2.2 Extension to Material-Specific Base Units & Metric/Imperial Display `[DOCUMENTED REQUIREMENT]`
Dimensius M1 currently stores all quantities in `mg` (`MG_PER_KG = 1_000_000`) and displays metric only (`fmtMass` — logged as `DIM-M1-003`). The unified schema **preserves `mg` elemental mass conservation** on every lot while adding material-specific primary base units and configurable display formatters:

| Dimension | Internal Base Unit | Integer Scale | Exact Metric Reference | Configurable Imperial Display (Display Only) |
| :--- | :--- | :--- | :--- | :--- |
| **Mass** (solids, bulk, ore, soil, chemical mass) | `mg` (milligram) `[VERIFIED: DIMENSIUS]` | `1 mg` | `1 g = 1,000 mg`; `1 kg = 1,000,000 mg` | `1 lb = 453,592.37 mg`; `1 oz = 28,349.523125 mg` |
| **Volume** (liquids, water columns, fuels, gases) | `mL` (milliliter) | `1 mL` | `1 L = 1,000 mL`; `1 m³ = 1,000,000 mL` | `1 US gal = 3,785.411784 mL`; `1 fl oz = 29.5735295625 mL` |
| **Length** (lumber beams, pipes, cables, roads) | `mm` (millimeter) | `1 mm` | `1 m = 1,000 mm`; `1 km = 1,000,000 mm` | `1 in = 25.4 mm`; `1 ft = 304.8 mm` |
| **Discrete Count** (tools, doors, machines, assemblies) | `ea` (unit count) | `1 ea` | Indivisible item carrying exact `unitMassMg` & elemental breakdown | Same (`ea`) |
| **Financial (`DIM`)** | `µDIM` (micro-DIM) | `10^-6 DIM` | `1 DIM = 1,000,000 µDIM` (reconciles Dimensius `µ$`) | Configurable currency formatting |

*Every `MaterialDef` in v2 declares:*
```ts
export interface MaterialDefV2 {
  id: string;
  name: string;
  cls: 'raw' | 'processed' | 'waste' | 'gas' | 'component';
  primaryUnit: 'mg' | 'mL' | 'mm' | 'ea';
  massPerBaseUnitMg: number;  // Exact integer mg per 1 baseUnit (e.g., water: 1000 mg/mL; bulk solids: 1 mg/mg)
  comp: Partial<Record<ElementId, number>>; // Exact PPM summing to 1,000,000 (preserves Dimensius elemental law)
  refValueMicroDimPerKg: number; // Informational only — never creates currency
  color: string;
}
```

### 2.3 Exact Integer Accounting, Overflow Protection, Rounding & Serialization `[DOCUMENTED REQUIREMENT]`
* **Overflow Protection**: Dimensius M1 checks `Number.isSafeInteger` and `qty + c.qty > Number.MAX_SAFE_INTEGER` (`ledger.ts:103`) and uses `BigInt` for elemental sums (`addElements`). Unified v2 extends **`BigInt` arithmetic** to all multiplication steps (`qty * recoverBps`, `qty * refValue`, regional/planetary category totals) and throws `AccountingOverflowError` before any unsafe narrowing cast.
* **Zero-Loss Rounding Rule**: Reconciled directly with Dimensius `world.ts:242` (`recoverBps` out of `10000`), upgraded to `BigInt` to prevent `qty * bps` overflow above `9e11 mg`:
  ```ts
  const recovered = (BigInt(qty) * BigInt(recoverBps)) / 10_000n;
  const waste     = BigInt(qty) - recovered; // Invariant: recovered + waste === BigInt(qty) ALWAYS
  ```
  For financial fee/tax splits (`bps`), floor-divided shares assign exact remainder `R = total - Σ shares` deterministically to `fees:pool` or `clearing` so `Σ postings === 0n`.
* **Canonical Serialization**: Any `BigInt` / integer exceeding `2^53 - 1` (and all v2 ledger amounts uniformly) serializes as base-10 decimal strings (`"100000000"`) with explicit `unit`, `schemaVersion`, and canonical sorted keys for FNV-1a / SHA-256 verification.

---

## 3. Terrain Columns, Negative Elevations, Underground Strata & Water Hydrology `[PROPOSED — NOT YET IMPLEMENTED]`

Target v2 schema resolving Dimensius `BUGLOG.md` issues **`DIM-M1-001`** (water physics & lakebed hydrology) and **`DIM-M1-002`** (returning topsoil to terrain) while preserving Dimensius's verified `GEN_VERSION = 1` deterministic chunk discovery model:

```ts
export interface MaterialStratum {
  stratumId: string;
  zBottomMm: number;          // Supports negative elevations (e.g., -25000 mm = -25 m)
  zTopMm: number;             // Must satisfy zTopMm > zBottomMm
  materialId: string;         // e.g., 'topsoil', 'sand', 'clay', 'granite', 'iron_ore', 'copper_ore'
  lotOrigin: string;          // Preserves Dimensius lot provenance (e.g., '0,0' or 'fill:chr_abc')
  massMg: string;             // BigInt base-10 string
  discovered: boolean;        // Law 9: subsurface deposits revealed via exploration/drilling
}

export interface TileColumnV2 {
  tx: number;                 // 0..CHUNK-1
  ty: number;                 // 0..CHUNK-1
  surfaceZMm: number;         // Solid terrain top elevation (can be < 0 for Newport River bed)
  waterSurfaceZMm: number | null; // Water level elevation (null if dry)
  waterVolumeMl: string;      // BigInt mL; depthMm = max(0, waterSurfaceZMm - surfaceZMm)
  soilMoisturePpm: number;    // Supports infiltration/retention (DIM-M1-001)
  biomeId: string;
  parcelId: string | null;
  strata: MaterialStratum[];  // Bottom-to-top vertical layers (excavation/fill modifies top stratum)
  vegetationIds: string[];    // Rooted trees/crops (exact wood massMg + trunk/canopy dimensions)
  structureIds: string[];     // Multi-layer StructureEntity UUIDs overlapping this tile
  modified: boolean;
}
```
* **Terrain Modification (Dig & Deposit)**:
  * **Excavation** transfers exact `massMg` from the active top `MaterialStratum` (`terrain:<cx>,<cy>`) to `inv:<charId>` and lowers `zTopMm` / `surfaceZMm` proportionally.
  * **Deposit / Fill** (fixes `DIM-M1-002`) transfers exact `massMg` from `inv:<charId>` back onto `terrain:<cx>,<cy>`, raising `surfaceZMm` or creating a top fill stratum with zero material loss.
  * **Conservative Hydrology** (addresses `DIM-M1-001`): Bounded tile-to-neighbor water leveling conserves `waterVolumeMl` (and `massMg = waterVolumeMl * 1000`) across connected tiles, respecting impermeable structures and elevation gradients.

---

## 4. Non-Cubic Physical Objects, Multilayer Structures & Blueprints `[PROPOSED — NOT YET IMPLEMENTED in World; Spatial Geometry VERIFIED in M1]`

Spatial occupancy & non-cubic volume validation (`VolumeDimensionsMm`, `SpatialEntity`, `SpatialIndex3D`) is implemented and unit-tested in `packages/simulation-core/src/adapters/spatial.ts` during M1. The full `BlueprintV2` / `StructureEntityV2` world integration below is scheduled for **M2** to resolve Dimensius `BUGLOG.md` **`DIM-M1-007`** (*"Cannot place structures on constructed floors"*) and **`DIM-M1-009`** (*"Multilayer construction"*):

```ts
export type ConstructionLayer =
  | 'foundation' | 'floor' | 'wall' | 'roof' | 'door' | 'window' | 'stairs'
  | 'furniture' | 'machinery' | 'storage' | 'electrical' | 'water_pipe'
  | 'road' | 'bridge' | 'industrial';

export interface PhysicalVolumeMm {
  widthXMm: number;           // e.g., wall = 200 mm thick × 1000 mm long × 2600 mm tall
  depthYMm: number;
  heightZMm: number;          // Variable vertical dimensions; supports multi-story clearances
  pivotOffsetMm: { x: number; y: number; z: number };
  shape: 'BOX' | 'CYLINDER' | 'SLOPE' | 'COMPOUND_AABB';
}

export interface BlueprintV2 {
  blueprintId: string;        // e.g., 'wood_wall', 'plank_floor', 'stone_wall', 'brick_wall', 'furnace', 'iron_door'
  legacyBlockId?: number;     // Maps cleanly to Dimensius B.WOOD_WALL (16)..B.IRON_DOOR (21)
  displayName: string;
  layer: ConstructionLayer;
  volumeMm: PhysicalVolumeMm;
  cost: Array<{ materialId: string; baseUnit: 'mg' | 'mL' | 'mm' | 'ea'; qty: string }>;
  recoverBps: number;         // Exact Dimensius basis points (e.g., 8500 = 85%, 9000 = 90%, 7000 = 70%, 9500 = 95%)
  solid: boolean;
  stationTag?: 'furnace' | 'workbench' | 'sawmill';
  requiredToolTags: string[]; // Addresses DIM-M1-006
  allowedSupportLayers: Array<ConstructionLayer | 'terrain_solid' | 'terrain_submerged'>;
  renderHints: {
    phaser2DKey: string;
    three3DModelKey: string;
  };
}

export interface StructureEntityV2 {
  id: string;                 // Persistent UUID shared by 2D, 3D, and DB
  blueprintId: string;
  layer: ConstructionLayer;   // Allows wall + door + furniture ON TOP OF plank_floor (fixes DIM-M1-007)
  coord: CanonicalCoord;      // Fractional mm position; supports negative Z & multiple floors
  floorIndex: number;         // 0 = ground, -1 = basement, +1 = 2nd floor (for 2D Z-slicing)
  yawMillideg: number;        // 0..359999
  volumeMm: PhysicalVolumeMm;
  ownerId: string;
  permissionGroupId: string;
  containedLots: Array<{ lot: string; qty: string; baseUnit: string }>; // Exact materials locked in struct:<chunkKey>
  integrityPermille: number;  // 0..1000
  seq: number;                // Creation ledger sequence
  version: number;            // Optimistic concurrency version
}
```

---

## 5. Character, Inventory & DIM Financial Ledger

### 5.1 Unified Character State (Merging Dimensius `character.ts` + TerraTrade `App.tsx`)
```ts
export interface UnifiedCharacter {
  charId: string;             // Permanent Dimensius ID ('chr_...') — never derived from socket.id
  playerId: string;           // Verified Firebase Auth UID
  name: string;
  appearance: { skin: number; hair: number; hairColor: number; outfit: number }; // Preserved from Dimensius
  attrs: { str: number; dex: number; int: number; end: number; per: number };    // Preserved from Dimensius
  vitals: {                   // Preserved from TerraTrade (moved to authoritative Simulation Layer)
    healthPermille: number;   // 0..1000
    hungerPermille: number;
    thirstPermille: number;
  };
  coord: CanonicalCoord;      // Fractional 3D position shared by 2D & 3D
  yawMillideg: number;
  unitPreference: 'metric' | 'imperial'; // Resolves DIM-M1-003
  activePerspective: '2d_overhead' | '3d_overhead' | '3d_third_person' | '3d_first_person' | 'strategic_map';
  version: number;
}
```

### 5.2 Reconciled Financial Ledger (`economy.ts` → DIM Ledger) `[VERIFIED: M1 / DIMENSIUS]`
Preserves Dimensius's verified `MoneyLedger` invariants verbatim (`packages/simulation-core/src/sim/economy.ts` + non-breaking DIM aliases in `packages/simulation-core/src/index.ts`):
* `1 DIM = 1,000,000 µDIM` (`MICRO_DIM_PER_DIM = 1_000_000`).
* `GENESIS_MICRO_DIM = 100_000_000` (`100.00 DIM` / simulated reference value `$100.00` protected genesis capital).
* Protected system accounts: `treasury:genesis` (never debitable in M1–M3), `treasury:growth`, `settlement:reserve`, `fees:pool`.
* Hard block on `redeemable:*` and `external:*` transfers; zero real-money or crypto settlement.
* `RegionalFactors` (`regionId`, `laborCostPpm`, `energyCostPpm`, `transportCostPpm`, `demandPpm`, `supplyPpm`, `populationIndexPpm`, `taxRateBps`) and `FeeSchedule` (`transferFeeBps`, `marketFeeBps`) carried forward intact.
* **TerraTrade Cleanup (M1 Status)**: Client Alpaca credential inputs are quarantined in `src/App.tsx`, and server-side currency minting on socket join (`currency: 1000`) + unverified trade settlement are blocked in `server.ts` / `src/server/security.ts`. Production `firebase-blueprint.json` and `firestore.rules` remain unmodified during M1 per M1 non-production-change constraints and are queued for controlled M2/M3 migration.

---

## 6. Persistence Format & 32 × 32 PoC World Layout

### 6.1 Non-Destructive Persistence Evolution (`serialize.ts` v1 → v2)
Dimensius M1's verified multi-part chunked format (`l`, `w0..`, `d0..`, `c0..`, `p-<charId>`, 100k char max per part, `SaveManager` revision conflicts, refuse-on-corrupt `deserializeWorld()` with `w.verify()`) is preserved for `schemaVersion: 1` saves and extended cleanly to `schemaVersion: 2`:
* `m` (manifest): Adds `schemaVersion: 2`, `regionOrigin`, `chunkSize`, `worldMassChecksum`.
* `c0..` (modified chunks): Stores `TileColumnV2` deltas (surfaceZ, waterVolumeMl, modified strata) + `StructureEntityV2[]` with persistent UUIDs.
* `l` (ledger): Stores `BigInt` base-10 strings for `inflow`, `env:atmosphere`, `money` (`µDIM`), `hw` sequence watermarks, and recent `history`.

### 6.2 Shared 32 × 32 Newport River PoC Specification (M2)
Composed of `2 × 2` chunks (`CHUNK = 16`, covering `x ∈ [0..31] m`, `y ∈ [0..31] m`) anchored to Newport, NC (`GEN_VERSION = 2` PoC fixture):
* **Soil**: Gently sloped coastal loam/topsoil (`surfaceZ: +0.5 m .. +2.5 m`) over clay/granite strata down to `z = -10.0 m`.
* **Stone**: Exposed granite ridge (`surfaceZ: +2.0 m .. +3.5 m`) + subsurface iron/copper ore seams at `z < 0`.
* **Water**: Newport River edge channel (`surfaceZ: -2.0 m .. -0.2 m`, `waterSurfaceZ = 0.0 m`) with real depth (`0.2 m .. 2.0 m`) and accounted `waterVolumeMl`.
* **Trees**: Rooted pine/oak entities (`wood` mass in `mg`, variable trunk/canopy dimensions in `mm`).
* **Starter Shelter**: Multi-layer `StructureEntityV2` set (`plank_floor` on `floor` layer + non-cubic `200mm`-thick `wood_wall` segments on `wall` layer + `iron_door` on `door` layer), proving `DIM-M1-007` resolution and non-cubic 2D/3D parity.
* **Player Character**: Persistent `UnifiedCharacter` with `inv:<charId>` and `0` unaccounted milligrams across the entire `32 × 32` world.
