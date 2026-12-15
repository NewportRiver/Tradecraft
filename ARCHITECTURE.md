# TerraTrade — Dimensius Unified Architecture

> **DOCUMENT STATUS: M1 COMPLETE — AT M1 REVIEW GATE (v0.3 — Awaiting Approval Before M2)**  
> Reconciled against verified source code and executed M1 extraction (`@newportriver/simulation-core`) and baseline security hardening (`src/server/security.ts`, `server.ts`, `vite.config.ts`, `src/game/engine.ts`, `src/App.tsx`):  
> - **Dimensius**: `https://github.com/NewportRiver/Dimensius` (`main@f76e02b`, `feature/tesana-milestone-001@3725fc6`, `release/web-playable@0ec33fe`)  
> - **TerraTrade (`Tradecraft`)**: `https://github.com/NewportRiver/Tradecraft` (`main@615ffa4` + local M1 working tree)  
>
> **Evidence Tags:**  
> - `[VERIFIED: TERRATRADE]` — Directly inspected / tested in TerraTrade source.  
> - `[VERIFIED: DIMENSIUS]` — Directly inspected / tested in Dimensius `3725fc6` and extracted `@newportriver/simulation-core`.  
> - `[APPROVED DECISION]` — Formally approved under Reconciled M0 v0.2 & M1 Authorization.  
> - `[PROPOSED — NOT YET IMPLEMENTED]` — Target v2/M2+ architecture not yet active in runtime simulation.

---

## 1. Architectural Vision & Preservation Mandate

`[DOCUMENTED REQUIREMENT]`

**Objective:** *One world. Multiple perspectives. One persistent economic and physical reality.*

Inspection of both repositories confirms an exceptional natural fit: **both projects are TypeScript + Vite web applications**, and their existing strengths are almost completely complementary rather than redundant.

| Project | Verified Stack & Existing Strengths | Role in Unified Architecture |
| :--- | :--- | :--- |
| **Dimensius** `[VERIFIED: DIMENSIUS]` | TypeScript `5.9` + Vite `7` + **Phaser `3.90.0`** 2D pixel-art renderer (`src/render/art.ts`, `scene.ts`, procedural `16×16 px` atlas). Already implements a pure-TS, zero-DOM **Simulation Core** (`src/sim/`) with 9-element chemistry conservation (`BigInt`), atomic staged `Ledger`, lot-origin tracking (`mat#origin`), `atmosphere`/`waste` accounts, `MoneyLedger` (`$100` protected genesis capital), deterministic `GEN_VERSION` chunk generator, conflict-aware `SaveManager`, and 17-test `selftest.ts` suite (`T1–T17`). | **Authoritative Simulation Foundation & 2D Pixel-Art Presentation Engine.** Its pure-TS `src/sim/` core becomes the nucleus of the shared Simulation Layer (extended for 3D Z-elevation, non-cubic structures, water depth, and multiplayer), and its Phaser 2D renderer is preserved as the 2D Presentation adapter. |
| **TerraTrade** `[VERIFIED: TERRATRADE]` | TypeScript `5.8` + Vite `6` + React `19` + Tailwind `4` + **Three.js `0.183.2`** + Cannon-es `0.20` + Express `4` + Socket.io `4.8` + Firebase Auth/Firestore. Already provides 3D viewport lifecycle, mobile touch HUD/joystick, docked hotbar, modular UI modals, and Node/Express + Socket.io server scaffolding. | **3D Presentation Engine, Multi-Camera Interaction, React UI Shell & Authoritative Multiplayer/Cloud Infrastructure Foundation.** |

### Non-Negotiable Development Restrictions
1. Preserve existing TerraTrade functionality and repository history.
2. Preserve existing Dimensius functionality (`T1–T17` non-regression) and repository history.
3. Do **not** replace either rendering engine — **Phaser 3 (2D pixel-art)** and **Three.js (3D)** co-exist as sibling Presentation adapters over the same simulation state.
4. Do **not** perform destructive migrations (preserve Dimensius `GEN_VERSION = 1` world generation compatibility and existing save integrity).
5. Do **not** implement real-money deposits, withdrawals, brokerage APIs, or live crypto settlement without separate authorization.
6. Do **not** maintain duplicate authoritative simulation logic across 2D and 3D clients.

---

## 2. The Ten Fundamental Laws (Simulation Invariants)

`[DOCUMENTED REQUIREMENT]` / `[VERIFIED: DIMENSIUS]`

Dimensius M1 already enforces Laws 1, 2, 3, 5, 9, and 10 locally in `src/sim/ledger.ts`, `src/sim/economy.ts`, `src/sim/recipes.ts`, and `src/sim/world.ts`. The unified Simulation Layer extends these laws to 3D space, multiplayer, and regional workers:

1. **Conservation of Matter**: Enforced at **chemical-element precision** (`O, Si, Al, Fe, Ca, C, H, Cu, Na` in integer PPM via `BigInt`) across `terrain`, `inv`, `struct`, `waste`, and `env:atmosphere` accounts (`[VERIFIED: DIMENSIUS]`). No material enters except via one-time deterministic `discovery`; `creation` transactions are hard-rejected.
2. **Conservation of Financial Claims**: Balanced integer `µDIM` (reconciled from Dimensius `µ$`) double-entry ledger; protected `$100`-equivalent `treasury:genesis` cannot be debited; informational `valueOf()` never mints currency (`[VERIFIED: DIMENSIUS]`).
3. **Persistence**: Validated chunk deltas, structures, inventories, and ledger checkpoints survive disconnect and server restart; corrupt/unbalanced saves are refused rather than silently patched (`[VERIFIED: DIMENSIUS]`).
4. **Economic Valuation**: Market multipliers (`marketIndexPpm`) and `RegionalFactors` (`labor`, `energy`, `transport`, `demand`, `supply`, `taxRateBps`) replace TerraTrade's static AAPL mockup (`[VERIFIED: DIMENSIUS]` schema stub ready for M4).
5. **Transformation**: All extraction, refining, crafting, construction, demolition, and recycling declare exact inputs, outputs, byproducts, waste, and atmospheric emissions, validated element-by-element at startup (`validateRecipe()`).
6. **Ownership**: Parcels, structures (`owner` + permission groups), containers, and financial accounts have verifiable ownership records (`OwnerRecord` already stubbed in `economy.ts`).
7. **Protection**: Sanctuary rules, jurisdictions, and physical defenses are evaluated server-side inside the Simulation Layer (never client-side HUD toggles).
8. **Interdependence**: Physical goods occupy canonical coordinates and require transport; financial settlement never teleports inventory.
9. **Discovery**: Chunks register natural material once (`discovered` set + `discovery` ledger tx), preventing revisit-regeneration exploits (`[VERIFIED: DIMENSIUS]` T6/T15).
10. **Accountability**: Every mutation uses a unique monotonic `actor:seq` / UUID `commandId` with staged all-or-nothing commit semantics and FNV-1a state fingerprinting (`[VERIFIED: DIMENSIUS]`).

---

## 3. Four-Layer Decoupled Architecture

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 1: PRESENTATION LAYER (Client-Only, Co-Existing Engines)               │
│  ├── Dimensius 2D Renderer (Phaser 3.90.0: 16px pixel-art, Z-slice view)     │
│  ├── TerraTrade 3D Renderer (Three.js: Overhead, 3rd-Person, 1st-Person)     │
│  ├── Strategic Geographic Map (Regional / AO / Planetary LOD)                │
│  ├── Unit Formatters (Metric ↔ Imperial display toggle — resolves DIM-M1-003)│
│  └── Unified UI Shell (React 19 HUD/Modals + Touch Joystick + Diagnostics)   │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ Typed Intent Commands + Read Queries
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 2: GAMEPLAY INTERFACE LAYER (Shared Client Command & Adapter Bridge)   │
│  ├── Coordinate Adapters (Canonical Z-up ↔ Phaser 2D Y-down ↔ Three.js Y-up) │
│  ├── Command Builders (Move, Dig/Extract, Deposit, Build, Demolish, Craft)   │
│  ├── Perspective Manager (Hot-swaps Phaser 2D ↔ Three.js 3D without state    │
│  │   reload, socket reconnect, or asset duplication)                         │
│  └── Client-Side Prediction, Ghost Previews & Reconciliation Buffer          │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ Authenticated Socket.io / RPC
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 3: SIMULATION LAYER (Pure TypeScript — Evolved from Dimensius src/sim) │
│  ├── World, Deterministic Chunk Engine (GEN_VERSION 1 + 2 Newport River)     │
│  ├── Continuous 3D Space (CanonicalCoord mm), Negative Z, Water Hydrology,   │
│  │   Underground Strata & Non-Cubic Multilayer Structures (resolves M1-007)  │
│  ├── Element-Conserving Material Ledger & Transformation/Recycling Engine    │
│  ├── Character State (Attributes + Survival Vitals + Persistent Inventory)   │
│  ├── DIM Double-Entry Financial Ledger & Regional Economic Factors           │
│  └── Self-Verification Engine (verify(), fingerprint(), Laws 1–10)           │
└──────────────────────────────────────┬───────────────────────────────────────┘
                                       │ Repository & Event Interfaces
                                       ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│ LAYER 4: INFRASTRUCTURE LAYER (Authoritative Server — Evolved from server.ts)│
│  ├── Firebase Auth ID Token Verification (firebase-admin)                    │
│  ├── Authoritative Regional Simulation Workers (AO / Chunk-scoped rooms)     │
│  ├── Global Authoritative Services (Identity, Ownership, DIM Ledger, Handoff)│
│  ├── Transactional Persistence (Chunk deltas + Dimensius SaveManager format  │
│  │   extended for Firestore/DB, conflict checkpoints, restart recovery)      │
│  └── Spatial Interest Management, Delta Compression & Diagnostics Telemetry  │
└──────────────────────────────────────────────────────────────────────────────┘
```

### Strict Dependency Boundary
* **Layer 3 (`src/sim/`)** MUST remain **100% pure TypeScript** with zero imports from `phaser`, `three`, `cannon-es`, `react`, `socket.io`, `firebase`, or DOM globals—preserving Dimensius's verified headless testability (`10,000` actions in `~0.3s`).

---

## 4. Canonical Coordinate System & Verified Conversion Adapters

`[DOCUMENTED REQUIREMENT]` reconciled with `[VERIFIED: DIMENSIUS]` and `[VERIFIED: TERRATRADE]`

### 4.1 Critical Axis Reconciliation Finding
Inspection of Dimensius (`src/render/scene.ts`, `src/app/input.ts`) and TerraTrade (`src/game/engine.ts`) revealed **two distinct legacy coordinate conventions**, neither of which matches the approved Canonical Coordinate System directly:

| System | East Axis | North Axis | Up / Elevation Axis | Chunk Size | Facing / Yaw Convention |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Approved Canonical Simulation** `[APPROVED DECISION]` | **`+X`** | **`+Y`** | **`+Z`** (supports `z < 0`) | **`CHUNK = 16`** (`32×32` PoC = `2×2` chunks) | **Clockwise positive yaw**: `0° = North`, `90° = East`, `180° = South`, `270° = West` (`yawMillideg ∈ [0..359999]`, implemented in `packages/simulation-core/src/adapters/coordinates.ts`) |
| **Dimensius M1 (`scene.ts`)** `[VERIFIED: DIMENSIUS]` | `+X` | **`-Y` (Screen Y-down)** | None (2D flat `[floor, block]`) | `CHUNK = 16` (`16×16`) | `facing: 0=South (+y_dim), 1=North (-y_dim), 2=West (-x), 3=East (+x)` (mapped cleanly via `canonicalYawToDimensiusFacing` / `dimensiusFacingToCanonicalYaw`) |
| **TerraTrade (`engine.ts`)** `[VERIFIED: TERRATRADE]` | `+X` | **`-Z`** (`KeyW` does `z -= speed`) | `+Y` | None (`1000×1000` plane) | Right-handed Y-up rotation `threeRotY = -canonicalYawRad` (`simToThree` / `canonicalYawToThreeRotY`) |

### 4.2 Exact Renderer Conversion Adapters

#### A. Canonical Simulation → Three.js (TerraTrade 3D — Right-Handed Y-Up, Meters)
Determinant = `+1` (pure proper rotation; preserves winding order and normals; camera-relative `floatingOrigin` prevents WebGL `float32` jitter):
```ts
// Canonical (East=+X, North=+Y, Up=+Z) -> Three.js (East=+X, Up=+Y, South=+Z)
export function simToThree(c: LocalCoordM, floatingOrigin: LocalCoordM = ZERO): ThreeVec3 {
  return {
    x:  (c.x - floatingOrigin.x),
    y:  (c.z - floatingOrigin.z),
    z: -(c.y - floatingOrigin.y),
  };
}

export function threeToSim(v: ThreeVec3, floatingOrigin: LocalCoordM = ZERO): LocalCoordM {
  return {
    x:  v.x + floatingOrigin.x,
    y: -v.z + floatingOrigin.y,
    z:  v.y + floatingOrigin.z,
  };
}
```

#### B. Canonical Simulation → Dimensius Phaser 2D (Screen Y-Down, `TS = 16 px/m`)
Explicitly accounts for Dimensius's verified Y-down Phaser world space (`scene.ts`) and 4-direction sprite sheet (`facing 0..3`):
```ts
// Canonical (East=+X, North=+Y, Up=+Z) -> Phaser 2D World (East=+X px, South=+Y px)
export function simToPhaser2D(c: LocalCoordM, tilePx = 16): { wx: number; wy: number; zM: number } {
  return {
    wx:  c.x * tilePx,
    wy: -c.y * tilePx, // CRITICAL: Inverts Canonical North (+Y) to Phaser Screen Up (-Y)
    zM:  c.z,
  };
}

export function phaser2DToSim(wx: number, wy: number, activeZM: number, tilePx = 16): LocalCoordM {
  return {
    x:  wx / tilePx,
    y: -wy / tilePx,
    z:  activeZM,
  };
}

// Tile index mapping for Dimensius legacy GEN_VERSION=1 compatibility:
// tileX = Math.floor(c.x), tileY = Math.floor(c.y); phaserTileY = -tileY - 1
```
*Facing Adapter*: Maps canonical movement `(dx, dy)` where `+dy = North` to Dimensius sprite sheet rows: `dy < 0 → 0 (South)`, `dy > 0 → 1 (North)`, `dx < 0 → 2 (West)`, `dx > 0 → 3 (East)`.

#### C. Canonical Simulation → Future Engines (e.g., Unreal Engine 5 — Left-Handed Z-Up, Centimeters)
```ts
export function simToUnrealCm(c: LocalCoordM, origin: LocalCoordM = ZERO) {
  return {
    x:  (c.x - origin.x) * 100,
    y: -(c.y - origin.y) * 100, // East=+X, South=+Y, Up=+Z (cm)
    z:  (c.z - origin.z) * 100,
  };
}
```

### 4.3 Planetary Geodesy (WGS84 + Regional Origins)
* Planetary reference: **WGS84 (`EPSG:4326`)**.
* Initial Regional Origin: **Newport, North Carolina / Newport River** (`34.7868° N, -76.8594° W, 0.0 m MSL` provisional anchor).
* Local simulation coordinates are projected in regional ENU meters (`±50 km` per region) and quantized to `1 mm` integers (`xMm, yMm, zMm`) for deterministic serialization.

---

## 5. Perspective Parity & Physics Reconciliation

* **Dual-Engine Viewport Host**: Both Phaser 3 (`#dim-2d-canvas`) and Three.js (`#terra-3d-canvas`) can mount cleanly as mutually exclusive active views controlled by the Layer 2 `PerspectiveManager`. Switching perspective pauses/detaches the inactive render loop, preserves the active `World` snapshot & network session, and swaps camera controllers without modifying character state or inventory.
* **Authoritative Movement & Collision Parity**:
  * `[VERIFIED: DIMENSIUS]` Dimensius `scene.ts:111-114` uses a `0.28 m` half-width character footprint tested against `world.isSolid(x, y)` with attribute-driven speed `3.2 + end * 0.14` m/s and reach `2.3 + per * 0.12` m.
  * `[VERIFIED: TERRATRADE]` TerraTrade `engine.ts:218-226` directly mutates Cannon-es body positions at `0.1` units/frame with fixed reach `3`.
  * **Unified Rule `[APPROVED DECISION]`**: Authoritative speed, reach, and lightweight pure-TS 3D spatial occupancy & collision (`SpatialIndex3D` in `packages/simulation-core/src/adapters/spatial.ts`, supporting non-cubic volumes `<1m` and `>1m`, negative Z, multiple floors, structures on floors, terrain clearance, and construction validation) execute in Layer 3 so 2D and 3D players obey identical physics and reach rules. Existing TerraTrade **Cannon-es** functionality is **preserved** during M1; Rapier is **not** introduced as an authoritative dependency in M1. Advanced rigid-body evaluation is deferred until shared world and gameplay foundations are operational.

---

## 6. Authoritative Multiplayer & Regional Worker Architecture

`[DOCUMENTED REQUIREMENT]` reconciled with `[VERIFIED: TERRATRADE]` (`server.ts`) and `[VERIFIED: DIMENSIUS]` (`expansion.md`, `persist/save.ts`)

1. **Authentication & Identity**: Verify Firebase ID tokens on Socket.io connection (`firebase-admin`) and map to permanent `CharacterProfile.charId` (already decoupled from `playerId` and `worldId` in Dimensius `character.ts`).
2. **Authoritative Command Execution**: Clients emit typed commands (`dig`, `deposit`, `build`, `demolish`, `craft`, `dump`, `move`, `trade`) tagged with `actor:seq` (matching Dimensius `Ledger.nextSeq()`). Server validates and commits via `World` + `Ledger`, broadcasting deltas only to subscribed chunk rooms.
3. **Regional Simulation Workers & AO Decoupling**: Per Dimensius `expansion.md`, each **Area of Operations (AO)** separates physical geography, simulation authority (dynamically splittable regional workers), political jurisdiction, sanctuary policy, and economy. Crossing regional workers uses two-phase atomic handoff with replay/duplication protection.
4. **Tesana SDK Decoupling**: `[VERIFIED: DIMENSIUS]` Dimensius `src/app/platform.ts` and `index.html` support Tesana cloud save with automatic `LocalAdapter` fallback. The unified infrastructure adds a `ServerStorageAdapter` / `FirestoreAdapter` implementing the same `StorageAdapter` interface (`src/persist/storage.ts`) so Dimensius's standalone web build and Tesana export remain intact.

---

## 7. Reconciled Architectural Compatibility Matrix

| Subsystem | TerraTrade `[VERIFIED: TERRATRADE]` | Dimensius `[VERIFIED: DIMENSIUS]` | Compatibility | Unified Resolution |
| :--- | :--- | :--- | :--- | :--- |
| **Language & Build** | TypeScript `5.8`, Vite `6.2`, React `19` | TypeScript `5.9`, Vite `7.1`, Vanilla DOM | **Very High** | Align on single TypeScript + Vite workspace; zero language bridge needed. |
| **2D / 3D Rendering** | Three.js `0.183.2` (`src/game/engine.ts`) | Phaser `3.90.0` (`src/render/scene.ts`, `art.ts`) + `three@0.185.1` already in `package.json` | **Very High (Additive)** | Preserve Phaser 3 for 2D pixel-art and Three.js for 3D as sibling Layer 1 adapters. |
| **Simulation Core** | Coupled inside Three.js `GameEngine` | Pure TS `src/sim/` (`ledger`, `materials`, `recipes`, `world`, `economy`, `worldgen`, `character`) | **High (Dimensius Wins Core)** | Adopt Dimensius `src/sim/` as Layer 3 foundation; extend with 3D Z-elevation, non-cubic structures, water hydrology, and TerraTrade vitals. |
| **Coordinate System** | Flat 3D Y-up (`East=+X, South=+Z, Up=+Y`), `1000×1000` | Flat 2D Y-down (`East=+X, South=+Y`), `CHUNK = 16` | **Incompatible (Requires Adapter)** | Standardize Layer 3 on Canonical `East=+X, North=+Y, Up=+Z`; add exact `simToThree` and `simToPhaser2D` adapters. |
| **Material Accounting** | Unvalidated float counts; `addBuilding()` creates free blocks | Exact integer `mg` + 9-element `BigInt` chemistry conservation + `waste`/`atm` + `recoverBps` | **High (Dimensius Wins Core)** | Adopt Dimensius `Ledger` + extend with material-specific base units (`mg, mL, mm, ea`), `BigInt` aggregate overflow safety, and Imperial/Metric display formatters. |
| **Construction** | Free `1×1×1` cubes, unpersisted | 6 structures with exact material cost + `recoverBps` demolition; limited to 1 `block` per tile (`DIM-M1-007`) | **Medium** | Replace single `block` slot with layered non-cubic `StructureEntity[]` while keeping Dimensius's exact `containedMaterials` + `recoverBps` accounting. |
| **Economy** | Hardcoded `$1000`, static AAPL modal, Alpaca key inputs (security risk) | Integer `µ$` `MoneyLedger`, protected `$100` `treasury:genesis`, blocks `redeemable:`/`external:`, `RegionalFactors` stub | **Incompatible (Dimensius Wins Core)** | Remove/quarantine Alpaca UI; adopt Dimensius `MoneyLedger` (aligned to `µDIM`) and wire TerraTrade's Market UI shell to it. |
| **Vitals & Attributes** | Client-only Health/Hunger/Thirst (`App.tsx`) | Character attributes (`str, dex, int, end, per`) driving capacity, speed, reach, dig cooldown (`character.ts`) | **High (Complementary)** | Combine Dimensius `CharacterProfile` + attributes with server-authoritative TerraTrade vitals inside Layer 3. |
| **Multiplayer & Auth** | Express + Socket.io + Firebase Auth (currently unauthenticated/client-trusted) | Single-player browser-only (`Session` + `SaveManager` + Tesana SDK fallback) | **Complementary** | Preserve Express + Socket.io + Firebase Auth; add `firebase-admin` verification and run Dimensius `World` authoritatively on server. |
| **Persistence** | Client-writable Firestore `users/{uid}`; RAM-only world | Multi-part chunked JSON (`serialize.ts`) + revision conflict checkpoints + refuse-on-corrupt `verify()` | **Complementary** | Lock down `firestore.rules`; back server persistence with Dimensius's `serializeWorld`/`verify()` discipline + atomic delta storage. |
| **Physics** | Client Cannon-es (position mutated directly) | `0.28m` 2D AABB against `world.isSolid()`; `@dimforge/rapier2d/3d` listed in `package.json` | **Low–Medium** | Authoritative 3D AABB/volume collision in Layer 3 for 2D/3D parity; evaluate Cannon-es vs Rapier only for optional visual/worker rigid-body needs. |

---

## 8. Approved Engineering Decisions (M1 Locked)

All five open architectural items from M0 v0.2 have been formally resolved and implemented or locked in M1:

1. **`[APPROVED DECISION]` World Generation (`CHUNK = 16`, `GEN_VERSION = 1`)**: Retained verbatim in `@newportriver/simulation-core/src/sim/worldgen.ts`. The `32 × 32` PoC in M2 will compose four (`2 × 2`) `16 × 16` chunks. Historical save compatibility is verified via actual v1 bundle cross-import fixtures (`tests/simulation-equivalence.test.ts` + differential test against `3725fc6`).
2. **`[APPROVED DECISION]` Financial Accounting (`1 DIM = 1,000,000 µDIM`)**: Protected genesis capital = `100,000,000 µDIM` (simulated reference value `$100.00`). Existing `MoneyLedger` rules, protected accounts, transaction validation, and `redeemable:`/`external:` blocks are preserved byte-for-byte with additive DIM aliases (`MICRO_DIM_PER_DIM`, `GENESIS_MICRO_DIM`, `GENESIS_REFERENCE_USD`). Zero real-money/crypto settlement.
3. **`[APPROVED DECISION]` Canonical Coordinates & Clockwise Yaw**: `East = +X`, `North = +Y`, `Elevation = +Z`; clockwise positive yaw where `North = 0°`, `East = 90°`, `South = 180°`, `West = 270°`. Implemented in `packages/simulation-core/src/adapters/coordinates.ts` with explicit Three.js, Phaser 2D, UE5, and WGS84 Newport NC ENU adapters without mutating historical Dimensius sprite/world data.
4. **`[APPROVED DECISION]` Physics**: Lightweight renderer-independent pure-TS 3D spatial occupancy & collision system (`packages/simulation-core/src/adapters/spatial.ts`) implemented for non-cubic multilayer placement and terrain collision. Existing TerraTrade **Cannon-es** physics is preserved intact; Rapier is NOT added in M1.
5. **`[APPROVED DECISION]` Persistence**: Existing Firebase infrastructure and Dimensius `SaveManager` behavior are retained in M1 without modifying deployed production `firestore.rules` or introducing dual authoritative ledgers. Final authoritative DB selection (Firestore vs. PostgreSQL) remains deferred until throughput, atomicity, concurrency, durability, and regional transfer workloads are measured.
