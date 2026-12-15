# Dimensius Source Audit (`M1-E`)

**Developer:** Newport River Company  
**Audited Repository:** `https://github.com/NewportRiver/Dimensius`  
**Audit Date:** 2026-12-15  
**License Verified:** MIT License — Copyright (c) 2025 Bart (`LICENSE` verified on `main` and `feature/tesana-milestone-001`).

---

## 1. Audited Branches & Exact Source Commit Identifiers

| Branch | Commit SHA | Commit Timestamp (UTC) | Scope |
| :--- | :--- | :--- | :--- |
| `main` | `f76e02b2636a99cfb525754da1927071e2cc01ae` | `2026-12-11T16:42:16Z` | Design authority (`GAME_DESIGN.md`, `MASTER_PLAN.md`, `expansion.md`, `FEATURES.md`, `BUGLOG.md`, `README.md`, `LICENSE`). |
| `feature/tesana-milestone-001` | `3725fc629f6b41be37fcee08edcfa86de587911f` | `2026-12-11T02:48:02Z` | Full Milestone 1 TypeScript source (`src/sim/`, `src/persist/`, `src/render/`, `src/app/`, `src/ui/`, `src/tests/selftest.ts`), UI `.webp` assets, `docs/DIM-GIT-001_baseline.md`, `docs/DIM-TES-001_acceptance.md`. |
| `release/web-playable` | `0ec33fe5cbd9e8af2e64eeb533f76e58462a5158` | `2026-12-11T02:51:42Z` | Compiled web export (`4,640,794` bytes, 26 files): `_app/index-BPRDV7ne.js`, `_app/phaser-Jt__PiWe.js`, `tesana-play.js`, `tesana-shell.js`, Draco & Basis WASM decoders, `build_manifest.json`, `docs/DIM-GIT-002_baseline.md`. |

---

## 2. Source Path, Function & Dependency Audit (`feature/tesana-milestone-001`)

### 2.1 Pure Simulation Layer (`src/sim/` — Zero Renderer / Zero DOM / Zero Storage Coupling)

| Source Path | Size | Key Exports & Functions | Verified Behavior (`[VERIFIED]`) |
| :--- | ---: | :--- | :--- |
| `src/sim/materials.ts` | 5,737 B | `MG_PER_G`, `MG_PER_KG`, `PPM`, `ELEMENTS` (9 elements: `O, Si, Al, Fe, Ca, C, H, Cu, Na`), `MATERIAL_LIST` (18 materials), `MATERIALS`, `validateMaterials()`, `lotKey()`, `lotMat()`, `lotOrigin()`, `addElements()`, `elementMg()`, `fmtMass()`, `fmtUsd()` | Integer milligram (`mg`) quantities; PPM element compositions sum strictly to `1,000,000`; exact `BigInt` elemental accumulation; lot provenance `mat#origin`. |
| `src/sim/tiles.ts` | 3,501 B | `kg()`, `F` (8 floors), `B` (4 natural blocks + 6 structures), `FLOORS`, `BLOCKS`, `STRUCTURE_ORDER`, `isStructure()`, `isNaturalBlock()`, `blockSolid()`, `floorSolid()` | Every floor/block declares exact material `Comp`; structures declare `cost` and integer `recoverBps` (`7000`–`9500`). |
| `src/sim/recipes.ts` | 3,735 B | `RECIPES` (6 recipes: `saw_planks`, `burn_charcoal`, `fire_brick`, `smelt_iron`, `smelt_copper`, `press_sawdust`), `RECIPE_BY_ID`, `validateRecipe()` | Every recipe explicitly tracks `inv`, `waste`, and `atm` (`oxygen`, `co2`, `water`, `ash`, `slag`, `sawdust`) and passes exact 9-element `BigInt` balance. |
| `src/sim/ledger.ts` | 10,659 B | `Ledger`, `CATEGORIES`, `catOf()`, `addTo()`, `Tx`, `Line`, `ConservationReport`, `ApplyHooks` | Double-entry staged atomic commit (with `faultAfterValidate` / `faultMidCommit` rollback hooks), `actor:seq` replay guard, hard rejection of `creation` txs, `verify()` full recomputation, FNV-1a `fingerprint()`. |
| `src/sim/economy.ts` | 4,505 B | `GENESIS_MICRO` (`100_000_000`), `MoneyLedger`, `RegionalFactors`, `FeeSchedule`, `OwnerRecord`, `DEFAULT_REGION`, `DEFAULT_FEES`, `valueOf()` | Simulated integer micro-units (`$100.00` protected `treasury:genesis` non-debitable); blocks `redeemable:`/`external:`; informational `valueOf()` never creates currency. |
| `src/sim/character.ts` | 2,481 B | `CharacterProfile`, `CharacterState`, `ATTR_BASE/MIN/MAX/POOL`, `capacityMg()`, `digCooldownMs()`, `moveSpeed()`, `reachTiles()`, `validAttrs()`, `randomId()` | Permanent `chr_` IDs decoupled from player account & world; attribute-driven carry capacity, speed (`3.2 + 0.14*end`), reach (`2.3 + 0.12*per`). Uses `globalThis.crypto` with `Math.random` fallback. |
| `src/sim/worldgen.ts` | 4,934 B | `GEN_VERSION` (`1`), `CHUNK` (`16`), `CHUNK_TILES` (`256`), `hashString()`, `hash32()`, `genChunk()`, `chunkComposition()`, `chunkKey()` | Deterministic FNV-1a/Murmur-style value noise; version-locked (`GEN_VERSION = 1` refuses unknown versions); computes exact pristine chunk material lots. |
| `src/sim/world.ts` | 17,513 B | `World`, `WORLD_ACTOR`, `WASTE`, `ATMOSPHERE`, `ATM_OXYGEN_MG`, `World.create()`, `chunk()`, `dig()`, `build()`, `demolish()`, `dump()`, `craft()`, `hasStationNear()`, `verify()`, `verifyStructures()`, `modsFingerprint()` | Single-discovery chunk registration; exact `recoverBps` demolition split (`back + rest === qty`); atomic ledger + tile/structure mutation; full cross-verification of ledger, money, and structures. |

### 2.2 Persistence Layer (`src/persist/`)

| Source Path | Size | Key Exports & Dependencies | Verified Behavior & Coupling Notes |
| :--- | ---: | :--- | :--- |
| `src/persist/storage.ts` | 4,089 B | `StorageAdapter`, `VersionConflict`, `MemoryAdapter`, `LocalAdapter`, `TesanaAdapter` | Clean storage interface; `LocalAdapter` touches browser `localStorage` (separated into `adapters/browserStorage.ts` during M1-B extraction). |
| `src/persist/serialize.ts` | 9,431 B | `SAVE_VERSION` (`1`), `serializeWorld()`, `deserializeWorld()`, `SaveCorrupt`, `splitByChars()` | Multi-part chunked JSON (`l`, `w0..`, `d0..`, `c0..`, `p-<charId>`, 100k char max/part); unmodified chunks re-derived deterministically; refuses corrupt/unbalanced saves via `w.verify()`. |
| `src/persist/save.ts` | 11,429 B | `SaveManager`, `SLOTS`, `checksum()`, `migrateManifest()`, `deviceTag()` | Atomic 3-side (`a/b/c`) manifest flip, version-conflict detection (never silently merges divergent worlds), 2 rolling checkpoints, portable JSON backup export/import. Only `deviceTag()` referenced `localStorage` (decoupled via optional `KeyValueLike` in M1-B). |

### 2.3 Presentation, App & Test Layers (Preserved in Dimensius; Not Coupled Into Core)

| Source Path | Role | Verified Notes |
| :--- | :--- | :--- |
| `src/render/scene.ts` (8,720 B), `src/render/art.ts` (10,848 B) | Phaser `3.90.0` 2D pixel-art renderer (`TS = 16 px`, procedural canvas atlas, `NEAREST` filtering) | Uses **Screen Y-down** (`+X = East`, `+Y = South`, `facing: 0=S, 1=N, 2=W, 3=E`); preserved unchanged via `simToPhaser2D` & `yawDegToDimensiusFacing` adapters. |
| `src/app/input.ts`, `platform.ts`, `session.ts`, `src/main.ts` | Input (KB + touch stick with negative iOS pointerId support), Tesana SDK bootstrap, autosave timers | Cleanly separated from `src/sim/`; Tesana SDK falls back to `LocalAdapter` offline. |
| `src/ui/ui.ts`, `diag.ts`, `dom.ts`, `util.ts` | Pure-DOM UI & Diagnostics test runner | Zero framework lock-in. |
| `src/tests/selftest.ts` (34,913 B) | 17 automated acceptance tests (`T0, T1–T7, T9–T17`) | Executed independently in Node 22 during M1-A: **17/17 PASSED** (10,000-action stress test in `0.9 s`, `0` discrepancies). |

### 2.4 Declared Dependencies (`feature/tesana-milestone-001/package.json`)
* Runtime: `three@0.185.1` *(unused in M1)*, `phaser@3.90.0` *(used)*, `@dimforge/rapier3d-compat@0.20.0` *(unused)*, `@dimforge/rapier2d-compat@0.20.0` *(unused)*, `three.quarks@0.17.1` *(unused)*.
* Dev: `@types/three@0.185.4`, `typescript@^5.9.2`, `vite@^7.1.5`.

---

## 3. Pre-Existing Open Defects & Feature Requests in Dimensius (`BUGLOG.md` / `FEATURES.md`)

Recorded separately from M1 integration regressions (all remain **OPEN / PROPOSED** until M2+ implementation and testing):
* `DIM-M1-001` (High, OPEN): Incomplete water physics and lakebed hydrology (`F.WATER` is currently a flat `40 kg` solid floor tile).
* `DIM-M1-002` (High, OPEN): Topsoil lost when attempting to return it to terrain (no terrain deposit/fill action yet).
* `DIM-M1-003` (Low, OPEN): Inventory weight measurement units (metric-only `fmtMass`).
* `DIM-M1-004` (Low, OPEN): Duplicate action notifications in UI.
* `DIM-M1-005` (High, OPEN): Wood crafting byproduct reporting/handling review.
* `DIM-M1-006` (Medium, OPEN): Missing harvesting and crafting tool requirements.
* `DIM-M1-007` (High, OPEN): Cannot place structures on constructed floors (`B.PLANK_FLOOR` occupies the single `block` slot).
* `DIM-M1-008` (Medium, OPEN): Pinch-to-zoom camera controls.
* `DIM-M1-009` / `DIM-M1-010` (OPEN features): Multilayer construction architecture & directional resource harvesting.
