# TerraTrade — Dimensius Integration Plan

> **DOCUMENT STATUS: M1 COMPLETE — STOPPED AT M1 REVIEW GATE (v0.3 — Awaiting Approval Before M2)**  
> Reconciled against verified repositories and completed M1 extraction & baseline security work:  
> - **Dimensius**: `https://github.com/NewportRiver/Dimensius` (`main@f76e02b`, `feature/tesana-milestone-001@3725fc6`, `release/web-playable@0ec33fe`)  
> - **TerraTrade (`Tradecraft`)**: `https://github.com/NewportRiver/Tradecraft` (`main@615ffa4` + M1 workspace)  
>
> **Development Gate:** M1-A through M1-E deliverables are complete and verified (`M1_REVIEW_REPORT.md`). **M2 implementation is strictly gated on formal review and approval of the M1 Completion Gate Report.**

---

## 1. Verified Repository & Branch Inventory (Reconciling Intake Manifest)

All three Dimensius branches and TerraTrade `main` have been inspected directly:

### 1.1 Dimensius (`NewportRiver/Dimensius`) `[VERIFIED: DIMENSIUS]`

| Branch | Verified Contents | Key Findings for Integration |
| :--- | :--- | :--- |
| **`main`** (`f76e02b`) | `README.md`, `GAME_DESIGN.md`, `MASTER_PLAN.md`, `expansion.md`, `FEATURES.md`, `BUGLOG.md`, `LICENSE` | Authoritative design docs, 10 Fundamental Laws, `expansion.md` AO & regional worker architecture (M2–M11), and shared `DIM-M1-001..010` bug/feature tracker. |
| **`feature/tesana-milestone-001`** (`3725fc6`) | Full TypeScript + Vite + Phaser 3.90 source (`src/sim/`, `src/render/`, `src/persist/`, `src/app/`, `src/ui/`, `src/tests/selftest.ts`), `docs/DIM-TES-001_acceptance.md`, `docs/DIM-GIT-001_baseline.md`, UI `.webp` assets | **Complete pure-TS Simulation Layer (`src/sim/`)** with 9-element chemistry conservation, 18 materials, 6 balanced recipes, `MoneyLedger` (`$100` genesis), `CHUNK=16` deterministic `worldgen.ts` (`GEN_VERSION=1`), Phaser 2D pixel-art `GameScene` + procedural `art.ts` (`TS=16`), multi-part `SaveManager`, and 17-test `selftest.ts` (17/17 passed on desktop Chromium; 10,000-action stress test in `~0.3s`). |
| **`release/web-playable`** (`0ec33fe`) | Pre-built web export (`_app/index-*.js`, `_app/phaser-*.js`, `tesana-play.js`, `tesana-shell.js`, Draco & Basis WASM decoders, `build_manifest.json`, `docs/DIM-GIT-002_baseline.md`) | Confirms static HTTP deployment footprint (`4.64 MB`), Phaser bundle (`1.2 MB`), Draco/Basis decoders already packaged for future 3D assets, and Tesana SDK fallback behavior. |

### 1.2 TerraTrade (`NewportRiver/Tradecraft`) `[VERIFIED: TERRATRADE]`
* **`main`** (`615ffa4` + local workspace): Express + Socket.io (`server.ts`), React 19 + Tailwind 4 + Framer Motion (`src/App.tsx`), Three.js + Cannon-es (`src/game/engine.ts`), Firebase Auth/Firestore (`src/firebase.ts`, `firestore.rules`, `firebase-blueprint.json`), plus local docs (`SURVIVAL_PLAN.md`, `UNREAL_MIGRATION.md`, `improve.md`, `changelog.md`, `buglog.md`, `schema.md`).

---

## 2. Reconciled Dependency Manifest

### 2.1 Existing Dependencies Across Both Repositories

| Dependency | TerraTrade `[VERIFIED]` | Dimensius `[VERIFIED]` | Unified Target Disposition |
| :--- | :--- | :--- | :--- |
| `typescript` | `~5.8.2` | `^5.9.2` | **Unify** on `^5.9.x` (strict mode enabled). |
| `vite` | `^6.2.0` | `^7.1.5` (requires Node `>=20.19`) | **Align** on Vite `6.2` or `7.1` after verifying container Node version (`node -v`). |
| `three` / `@types/three` | `^0.183.2` / `^0.183.1` | `0.185.1` / `0.185.4` | **Unify** on `three@0.185.x` (already declared in Dimensius!). |
| `phaser` | *(none)* | `3.90.0` | **Keep** in unified frontend for Dimensius 2D pixel-art renderer (code-split via dynamic import so 3D-only loads stay lean if needed). |
| `react` / `react-dom` / `tailwindcss` / `framer-motion` / `lucide-react` | `19.0` / `4.1` / `12.38` / `0.546` | *(Vanilla DOM)* | **Keep** for unified HUD, modals, and perspective switcher; wrap/preserve Dimensius diagnostic panel views. |
| `cannon-es` vs `@dimforge/rapier2d/3d-compat` | `cannon-es@0.20.0` (preserved in M1) | `rapier2d/3d@0.20.0` (unused) | **`[APPROVED DECISION]`**: Preserve `cannon-es` in TerraTrade; do **not** add Rapier in M1. Authoritative non-cubic 3D spatial occupancy lives in pure-TS `@newportriver/simulation-core` (`SpatialIndex3D`). |
| `three.quarks` | *(none)* | `0.17.1` (unused) | **Optional** for M5 3D gathering/crafting particle effects. |
| `express` / `socket.io` / `socket.io-client` | `4.21.2` / `4.8.3` | *(none — single-player)* | **Preserved & Hardened in M1** (`server.ts` + `src/server/security.ts`). |
| `firebase` | `^12.11.0` | *(none — Tesana/LocalStorage)* | **Preserved in M1**; server verifies Firebase RS256 ID tokens via Google's official JWKS endpoint using `node:crypto` (zero new secrets/deps). |
| `motion` (duplicate of `framer-motion`) | `^12.23.24` (unused) | *(none)* | **Deferred cleanup** (left untouched in M1 to avoid unrelated churn). |
| `@google/genai` | `^1.29.0` (unused) | *(none)* | Client `GEMINI_API_KEY` define **REMOVED** from `vite.config.ts` in M1. |

### 2.2 New Dependencies Required for Integration

| Package | Target Milestone | Purpose |
| :--- | :--- | :--- |
| `vitest` | M1 | Runs Dimensius's ported `T1–T17` suite + new canonical coordinate, overflow, law-invariant, and PoC tests in Node.js CI. |
| `firebase-admin` | M1 / M3 | Authoritative server-side Firebase ID token verification & privileged Firestore transactions. |
| `zod` (or zero-dep strict validators) | M1 / M2 | Runtime validation for Socket.io commands and v2 save payloads. |
| Licensed Newport, NC GIS/DEM & Hydrography data (USGS 3DEP / OpenStreetMap) | M4 / M5 | Real-world terrain & Newport River bathymetry beyond the `32×32` PoC (license verification required prior to ingestion). |

---

## 3. Reconciled Phased Milestones (M0–M5)

### M0: Documentation & Dimensius Reconciliation — COMPLETE
* Reconciled `ARCHITECTURE.md`, `WORLD_SCHEMA.md`, `INTEGRATION_PLAN.md`, and `TEST_PLAN.md` against both repositories; all 5 open engineering decisions formally approved.

### M1: Shared Simulation Extraction & Baseline Security — COMPLETE (At M1 Review Gate)
* **M1-A Baseline Preservation (DONE)**: Recorded exact GitHub SHAs (`Dimensius`: `f76e02b`, `3725fc6`, `0ec33fe`; `Tradecraft`: `615ffa4`), verified licenses, ran original Dimensius `T0, T1–T7, T9–T17` (17/17 PASS with 10,000-action stress test) and TerraTrade baseline build/lint, and recorded pre-M1 SHA-256 rollback checksums (`M1_REVIEW_REPORT.md` §11).
* **M1-B Shared Core Extraction (DONE)**: Extracted Dimensius `src/sim/`, `src/persist/`, and `src/tests/selftest.ts` into `@newportriver/simulation-core` (`/packages/simulation-core/`) with strict zero-DOM/zero-Node TypeScript boundary (`npm run typecheck:sim` = 0 errors), non-breaking DIM aliases (`1 DIM = 1,000,000 µDIM`, `100,000,000 µDIM` genesis), canonical coordinate & clockwise yaw adapters (`adapters/coordinates.ts`), and pure-TS non-cubic 3D `SpatialIndex3D` (`adapters/spatial.ts`).
* **M1-C TerraTrade Security Hardening (DONE)**: Added `src/server/security.ts` and hardened `server.ts`, `vite.config.ts`, `src/game/engine.ts` (preserving Cannon-es + adding `dispose()`, 20Hz move throttling, and `reconcilePosition()`), and `src/App.tsx` (Firebase ID token auth, React 19 immutable inventory fix, quarantined Alpaca UI, disabled prototype Exchange settlement). Production `firestore.rules` and `firebase-blueprint.json` remain untouched in M1.
* **M1-D Verification (DONE)**: Vitest suites (`tests/simulation-equivalence.test.ts`, `tests/coordinates-spatial.test.ts`, `tests/security-hardening.test.ts`) + side-by-side differential equivalence & historical v1 save cross-import verified (`0` discrepancies).
* **M1-E Engineering Documentation (DONE)**: All 9 architecture, schema, audit, reuse, reconciliation, gap, test, and review gate documents completed (`M1_REVIEW_REPORT.md`).

### M2: Shared 32 × 32 Newport River PoC (2D Phaser + 3D Three.js Parity) — GATED ON M1 APPROVAL
* **Gate**: Blocked until stakeholder review & formal approval of `M1_REVIEW_REPORT.md`.
* **Proposed Sequence (`M1_REVIEW_REPORT.md` §12)**:
  1. `M2-1`: Server-authoritative `@newportriver/simulation-core` session hosting (4-chunk `32×32` world, authenticated `World` commands, `SaveManager` persistence).
  2. `M2-2`: Controlled Firestore security rules & blueprint hardening (separate approved deployment step).
  3. `M2-3`: Additive `SpatialIndex3D` + multilayer `StructureEntityV2` / terrain fill integration (`DIM-M1-002`, `DIM-M1-007`, `DIM-M1-009`) without breaking v1 saves (`GEN_VERSION = 1`).
  4. `M2-4`: Dual-perspective `PerspectiveManager` mounting Phaser 3.90 (2D pixel-art via `simToPhaser2D`) + Three.js (Overhead / 3rd-Person / 1st-Person via `simToThree`) against identical authoritative world state.
  5. `M2-5`: Execute full Section 16 PoC Acceptance Tests (`AT-01..AT-12`) + desktop & physical Android benchmarks (`AT-13`).

### M3: Authoritative Multiplayer Server & Persistence
* Run `src/sim/World` authoritatively inside `server.ts` with `firebase-admin` Socket.io auth, `actor:seq` idempotency, spatial chunk rooms, client prediction/reconciliation, and transactional persistence (`serializeWorld` v2 + Firestore/DB checkpoints).
* Verify simultaneous **Android 2D player + Desktop 3D player** interacting in the same persistent `32×32` world without duplication or perspective advantage.

### M4: Civilization Gameplay, Hydrology & Simulated DIM Economy
* Address remaining open Dimensius Alpha items: `DIM-M1-001` bounded conservative tile hydrology, `DIM-M1-006` harvesting/crafting tool requirements, `DIM-M1-008` pinch-to-zoom, `DIM-M1-010` directional harvesting.
* Implement Newport Community Sanctuary & frontier boundaries (`expansion.md` M3–M6), parcel ownership/permissions, physical storage containers, non-teleporting cargo logistics, and wire TerraTrade's Market/Base/Defense modals to the authoritative DIM Exchange & Ledger (`$100` protected genesis capital; simulated only).

### M5: Cross-Platform Performance, Visual Upgrade & Regional Workers
* Three.js `InstancedMesh`, texture atlases, Draco/Basis GLB pipeline (reusing decoders already present in Dimensius `release/web-playable/decoders/`!), LODs, Web Worker offloading, adaptive Android presets.
* Distributed Regional Simulation Workers with two-phase atomic cross-region handoff and Newport, NC real-world GIS elevation/hydrography ingestion.

---

## 4. Reconciled Technical Risk Register

| ID | Risk | Severity | Status / Evidence | Mitigation |
| :--- | :--- | :--- | :--- | :--- |
| **R-01** | Dimensius runtime/language incompatibility | ~~Critical~~ → **Closed** | **RESOLVED** `[VERIFIED: DIMENSIUS]` — Both repos are TypeScript + Vite! | Native TS shared `src/sim/` package; zero FFI/transpilation bridge required. |
| **R-02** | Client-side currency/inventory tampering | **High** (Reduced from Critical in M1) | **Mitigated on Server in M1** (`server.ts`, `src/server/security.ts`); production `firestore.rules` intentionally deferred to M2-2 | Server now enforces Firebase ID tokens, zero currency minting on join, permanent `charId`, anti-teleport bounds, and refuses unbacked trade settlement. Deploy hardened `firestore.rules` in M2-2. |
| **R-03** | Secret & PII exposure (`GEMINI_API_KEY` in Vite `define`, Alpaca UI, cross-user Firestore reads) | **High** (Reduced from Critical in M1) | **Client Secret Leak & Alpaca UI Fixed in M1** (`vite.config.ts`, `App.tsx`); `firestore.rules` deferred to M2-2 | `GEMINI_API_KEY` removed from client bundle; Alpaca inputs quarantined; restrict Firestore cross-user reads in M2-2. |
| **R-04** | Conservation drift or `MAX_SAFE_INTEGER` overflow in large worlds | **High** | Verified exact in M1 v1 (`BigInt` elements; safe integer checks); v2 `BigInt` lot scaling queued for M2 | Keep `T0, T1–T7, T9–T17` regression gate; extend `BigInt` to `qty * recoverBps` and regional totals in M2/M3. |
| **R-05** | Dimensius Y-Down vs. Canonical Y-North Inversion Bug | **Low** (Mitigated in M1) | **Mitigated & Tested in M1** (`packages/simulation-core/src/adapters/coordinates.ts`, `tests/coordinates-spatial.test.ts`) | All coordinate & clockwise yaw transforms centralized and verified with round-trip tests. |
| **R-06** | Dimensius Single-Block-Slot Limitation (`DIM-M1-007`) | **Medium** | **Spatial Foundation Built in M1** (`SpatialIndex3D` supports structures on floors); World v2 integration queued for M2 | Integrate `SpatialIndex3D` + `StructureEntityV2[]` into `World` in M2-3 while keeping v1 read compatibility. |
| **R-07** | Tesana SDK Coupling in Dimensius Client | **Low** | **Decoupled in M1** (`packages/simulation-core/src/persist/storage.ts` + `adapters/browserStorage.ts`) | Keep `StorageAdapter` interface intact; add `ServerStorageAdapter` in M2/M3 without breaking standalone/Tesana builds. |
| **R-08** | GPU `float32` jitter at Earth-scale coordinates | **Medium** | **Adapter Implemented in M1** (`simToThree` floating origin + WGS84 Newport NC ENU in `coordinates.ts`) | Wire Three.js `GameEngine` to `simToThree` floating-origin subtraction during M2-4. |
| **R-09** | Android browser memory & FPS degradation | **High** | **Engine Leak & 60Hz Spam Fixed in M1** (`engine.ts` `dispose()` + 20Hz throttle); physical Android `AT-13` remains `NOT VERIFIED` | Add `InstancedMesh`, LODs, Draco/Basis assets, and physical Android Chrome telemetry in M2-5 / M5. |
| **R-10** | Data loss on server restart & React state double-mutation | **High** | **React Mutation Bug Fixed in M1** (`App.tsx`); server-side world persistence queued for M2-1 | Wire server `World` to `SaveManager` + transactional persistence in M2-1 / M3. |
| **R-11** | 2D vs 3D perspective unfair advantage or duplication on switch | **High** | **Engineered for M2** (`SpatialIndex3D` + `World` shared in `@newportriver/simulation-core`) | Execute speed, reach, and collision strictly in `@newportriver/simulation-core`; verify `AT-12` in M2-5. |
