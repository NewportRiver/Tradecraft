# TerraTrade — Dimensius Schema Reconciliation (`M1-E`)

**Developer:** Newport River Company  
**Status:** M1 Baseline Reconciled — All v2 schema changes addressing open Dimensius bugs are explicitly classified as **`[PROPOSED — NOT YET IMPLEMENTED]`**.

---

## 1. Authoritative Schema Status Classification

| Schema Layer | Current Status | Source of Truth |
| :--- | :--- | :--- |
| **Dimensius M1 Simulation & Save v1 Schema** | **`[VERIFIED & EXTRACTED IN M1]`** | `packages/simulation-core/src/sim/*`, `src/persist/serialize.ts` (`SAVE_VERSION = 1`, `GEN_VERSION = 1`, `CHUNK = 16`). |
| **Approved Canonical Coordinate & Spatial Types** | **`[IMPLEMENTED & TESTED IN M1 ADAPTERS]`** | `packages/simulation-core/src/adapters/{coordinates,spatial}.ts` (pure additive adapters; zero changes to historical v1 data). |
| **TerraTrade Firestore User Schema** | **`[VERIFIED LEGACY — NO PROD MIGRATION IN M1]`** | `src/App.tsx`, `firebase-blueprint.json`, `firestore.rules` (production DB untouched per M1 restriction). |
| **Unified World v2 Schema (Negative Z, Water Hydrology, Multilayer Structures, Material Units)** | **`[PROPOSED — M2+ ONLY]`** | `WORLD_SCHEMA.md` (requires M2 authorization & tests before modifying `World`/`serialize.ts`). |

---

## 2. Field-by-Field Reconciliation Table

### 2.1 World & Terrain

| Concept | Dimensius v1 (`[VERIFIED]`) | TerraTrade Legacy (`[VERIFIED]`) | Unified Target (`[PROPOSED M2+]` unless noted) |
| :--- | :--- | :--- | :--- |
| **Chunk Size** | `CHUNK = 16` (`16×16` tiles, `256` tiles/chunk) | None (`1000×1000` flat plane) | **Retain `CHUNK = 16`** `[APPROVED M1]`; `32×32` PoC = `2×2` chunks. |
| **Generator Version** | `GEN_VERSION = 1` (`genTileV1` immutable) | Unseeded `Math.random()` | **Retain `GEN_VERSION = 1`** `[APPROVED M1]`; add `GEN_VERSION = 2` for Newport River 3D strata `[PROPOSED M2]`. |
| **Coordinate Axes** | 2D Y-down (`+X East, +Y South`, no Z) | 3D Y-up (`+X East, +Y Up, -Z North`) | Canonical `+X East, +Y North, +Z Up` + clockwise yaw `0°=N` `[IMPLEMENTED IN M1 ADAPTER]`. |
| **Elevation & Underground** | Flat 2D `[floor, block]` | Flat `y = 0` plane | Fractional `zMm`, negative Z, vertical `MaterialStratum[]` `[PROPOSED M2]`. |
| **Water** | `F.WATER` solid flat tile (`40 kg`) (`DIM-M1-001` OPEN) | None | `waterSurfaceZMm`, `waterVolumeMl`, bounded conservative hydrology `[PROPOSED M2/M4 — resolves DIM-M1-001]`. |
| **Terrain Fill / Deposit** | Not implemented (`DIM-M1-002` OPEN) | None | Explicit `deposit` ledger tx moving `inv` → `terrain:<cx>,<cy>` `[PROPOSED M2 — resolves DIM-M1-002]`. |

### 2.2 Structures & Physical Objects

| Concept | Dimensius v1 (`[VERIFIED]`) | TerraTrade Legacy (`[VERIFIED]`) | Unified Target |
| :--- | :--- | :--- | :--- |
| **Placement Slot** | 1 `block` byte per tile (`DIM-M1-007` OPEN: walls cannot sit on `PLANK_FLOOR`) | Unchecked `addBuilding()` free `1×1×1` cube | Layered non-cubic `StructureEntityV2[]` backed by `SpatialIndex3D` (`[M1 SPATIAL ADAPTER TESTED; WORLD INTEGRATION PROPOSED M2 — resolves DIM-M1-007 & DIM-M1-009]`). |
| **Dimensions** | Implicit 1-tile grid | Fixed `1×1×1` m box | Arbitrary `DimensionsM` (`widthX, depthY, heightZ` `<1m` or `>1m`) `[M1 SPATIAL ADAPTER TESTED; BLUEPRINT REGISTRY PROPOSED M2]`. |
| **Structure Identity** | Chunk tile index `idx` + `seq` | None (ephemeral mesh) | Persistent global UUID shared across 2D, 3D, and DB `[PROPOSED M2]`. |
| **Demolition Accounting** | Exact `recoverBps` (`7000–9500` bps) → `inv` + `waste:world` | Not implemented | Preserve exact `recoverBps` accounting; upgrade multiplication to `BigInt` `[PROPOSED M2]`. |

### 2.3 Materials, Inventory & Financial Accounts

| Concept | Dimensius v1 (`[VERIFIED]`) | TerraTrade Legacy (`[VERIFIED]`) | Unified Target |
| :--- | :--- | :--- | :--- |
| **Material Units** | Integer `mg` (`MG_PER_KG = 1_000_000`) + 9-element PPM (`BigInt`); metric display only (`DIM-M1-003` OPEN) | Untyped integer counts (`amount: 10`) | Preserve `mg` + 9-element conservation `[M1 VERIFIED]`; add `mL`/`mm`/`ea` primary units + Metric/Imperial display toggle `[PROPOSED M2 — resolves DIM-M1-003]`. |
| **Inventory Storage** | `Ledger` account `inv:<charId>` (exact lots `mat#origin`) | Client React state `InventoryItem[]`; blueprint drifted (`string[]`) | Authoritative `inv:<charId>` in `Ledger`; remove blueprint drift `[PROPOSED M2/M3]`. |
| **Financial Currency** | `MoneyLedger` (`100,000,000` micro-units = `$100.00` protected `treasury:genesis`, blocks `redeemable:`/`external:`) | `currency: 1000` on signup/join (server join minting removed in M1); unused `alpacaApiKey`/`alpacaSecretKey` in blueprint | `1 DIM = 1,000,000 µDIM`; `100,000,000 µDIM` (`$100.00` ref) protected genesis `[APPROVED & ALIASED IN M1]`; remove legacy broker fields in M3 DB migration `[PROPOSED M3]`. |

### 2.4 Character Identity & Survival

| Concept | Dimensius v1 (`[VERIFIED]`) | TerraTrade Legacy (`[VERIFIED]`) | Unified Target |
| :--- | :--- | :--- | :--- |
| **Character ID** | Permanent `chr_<12hex>` (`CharacterProfile.charId`) | Ephemeral `socket.id` (replaced with deterministic `derivePermanentCharId(uid)` in M1-C!) | Permanent `chr_` ID bound to verified Firebase Auth `uid` `[M1-C SERVER IMPLEMENTED]`. |
| **Attributes & Vitals** | `str, dex, int, end, per` (`validAttrs()`) | Client `health, hunger, thirst` (`App.tsx`) | Unified `UnifiedCharacter` combining Dimensius attributes + server-authoritative vitals `[PROPOSED M2/M3]`. |

---

## 3. Proposed Firestore Security Rule Hardening (`[PROPOSED — NOT DEPLOYED IN M1]`)

Per M1 restriction (*"Do not introduce production database migrations or modify deployed infrastructure without separate authorization"*), `firestore.rules` was **not deployed or modified** in M1. Before M3 production multiplayer activation, the following verified TerraTrade rule gaps require stakeholder approval and deployment:
1. Replace `allow read: if isAuthenticated()` on `users/{userId}` with owner-only read (`allow read: if isOwner(userId)`) + a separate sanitized `publicProfiles/{charId}` collection.
2. Block client writes to authoritative fields (`currency`, `inventory`, `vitals`) so only the authoritative backend can mutate economic/material state.
3. Remove `alpacaApiKey` and `alpacaSecretKey` from `firebase-blueprint.json`.
4. Block direct client `create` on `trades/{tradeId}` (server-only double-entry ledger writes).
