# M1 Completion Gate Review Report

**Developer:** Newport River Company  
**Milestone:** M1 — Shared Simulation Extraction & Baseline Security (`M1-A` through `M1-E`)  
**Report Date:** 2026-12-15  
**Status:** **STOPPED AT M1 REVIEW GATE** (Awaiting approval before M2).

---

## 1. Files Created and Modified

### Created — Shared Simulation Package (`@newportriver/simulation-core`)
* `packages/simulation-core/package.json` — Package manifest (`@newportriver/simulation-core@0.1.0-m1`, zero dependencies, MIT).
* `packages/simulation-core/tsconfig.json` — Strict zero-DOM, zero-Node ES2022 compiler config (`"lib": ["ES2022"], "types": []`).
* `packages/simulation-core/README.md` — Provenance & behavioral equivalence specification.
* `packages/simulation-core/src/env.d.ts` — Minimal universal JS runtime globals (`setTimeout`, `performance`, `Crypto.getRandomValues`; excludes DOM & Node).
* `packages/simulation-core/src/index.ts` — Public barrel export + non-breaking DIM denomination constants (`MICRO_DIM_PER_DIM = 1_000_000`, `GENESIS_MICRO_DIM = 100_000_000`, `GENESIS_REFERENCE_USD = 100`).
* `packages/simulation-core/src/sim/{materials,tiles,recipes,ledger,economy,character,worldgen,world}.ts` — Byte-for-byte behavioral extraction from Dimensius `3725fc6`.
* `packages/simulation-core/src/persist/{storage,serialize,save}.ts` — Pure storage/serialization/`SaveManager` (browser `localStorage` isolated out of core).
* `packages/simulation-core/src/adapters/browserStorage.ts` — Isolated browser `LocalAdapter` and `browserDeviceTag()`.
* `packages/simulation-core/src/adapters/coordinates.ts` — Approved canonical coordinate system (`East=+X, North=+Y, Elevation=+Z`, clockwise yaw `0°=N/90°=E/180°=S/270°=W`), Three.js/Phaser 2D/UE5 converters, and WGS84 local ENU Newport, NC projection.
* `packages/simulation-core/src/adapters/spatial.ts` — Lightweight renderer-independent 3D bounding-volume & multilayer spatial occupancy validator.
* `packages/simulation-core/src/tests/selftest.ts` — Ported Dimensius `T0, T1–T7, T9–T17` acceptance suite.

### Created — Security Module, Automated Tests & M1-E Engineering Docs
* `src/server/security.ts` — RS256 Firebase ID token verification, CORS origin allowlist, deterministic permanent `charId` derivation, anti-teleport movement validation, and hardened non-settling trade validation with duplicate-`txId` rejection.
* `tests/simulation-equivalence.test.ts` — Dimensius `T0–T17` suite, 10,000-action stress test, `CHUNK=16`/`GEN_VERSION=1` determinism, DIM financial conservation, and historical v1 save-bundle compatibility.
* `tests/coordinates-spatial.test.ts` — Canonical coordinate/yaw adapter round-trips & non-cubic multilayer `SpatialIndex3D` tests.
* `tests/security-hardening.test.ts` — RS256 JWT auth, CORS, movement speed/bounds, trade idempotency & non-settlement, and bundle secret hygiene tests.
* `DIMENSIUS_SOURCE_AUDIT.md`, `COMPONENT_REUSE_MATRIX.md`, `SCHEMA_RECONCILIATION.md`, `INTEGRATION_GAP_ANALYSIS.md`, `M1_REVIEW_REPORT.md`.

### Modified — TerraTrade Hardening & M0 Doc Updates
* `server.ts` — Enforced Firebase ID token auth, CORS allowlist, permanent `charId`, anti-teleport move validation, explicit `tradeRejected` (never emitting false `tradeExecuted`), and `worldModifyRejected`.
* `vite.config.ts` — Removed client `process.env.GEMINI_API_KEY` define; added `@newportriver/simulation-core` alias.
* `tsconfig.json` — Added `@newportriver/simulation-core` path mapping.
* `package.json` — Added `vitest` (devDependency) and scripts `"test": "vitest run"`, `"typecheck:sim": "tsc -p packages/simulation-core/tsconfig.json"`.
* `src/game/engine.ts` — Preserved Cannon-es; added `dispose()`, 20Hz change-gated move throttling, and `reconcilePosition()`.
* `src/App.tsx` — Passed Firebase ID token to Socket.io handshake, added `moveRejected`/`tradeRejected` handlers, fixed immutable React inventory update, added unmount cleanup, quarantined Alpaca credential inputs, and marked Global Exchange modal as disabled non-settling preview.
* `ARCHITECTURE.md`, `WORLD_SCHEMA.md`, `INTEGRATION_PLAN.md`, `TEST_PLAN.md` — Updated with approved M1 decisions and verified M1 test evidence.

*(Unmodified by policy: `firestore.rules`, `firebase-blueprint.json`, `firebase-applet-config.json`, `src/firebase.ts`, `src/types.ts` — zero production database migrations or deployed infrastructure changes.)*

---

## 2. Source & Destination Commit Identifiers

* **Dimensius (`https://github.com/NewportRiver/Dimensius`)**:
  * `main`: `f76e02b2636a99cfb525754da1927071e2cc01ae` (`2026-12-11T16:42:16Z`)
  * `feature/tesana-milestone-001` (extraction source): `3725fc629f6b41be37fcee08edcfa86de587911f` (`2026-12-11T02:48:02Z`)
  * `release/web-playable`: `0ec33fe5cbd9e8af2e64eeb533f76e58462a5158` (`2026-12-11T02:51:42Z`)
* **TerraTrade (`https://github.com/NewportRiver/Tradecraft`)**:
  * Remote `main`: `615ffa479dc8f9b89cbfa840c5922cfb73f9317d` (`2026-03-21T20:37:29Z`)
  * **Environment Constraint Note (Honest Reporting)**: This AI Studio workspace does not expose a persistent `.git` directory (`git init` fails in the virtual filesystem) and has no push credentials to GitHub. Therefore, no remote branch was merged or pushed; pre-M1 baseline file SHA-256 checksums were captured in Section 11 below so the repository maintainer can commit these exact M1 files directly onto an isolated `integration/m1-simulation-extraction` branch upon export/sync.

---

## 3. Shared Package Structure (`@newportriver/simulation-core`)

```text
packages/simulation-core/
├── package.json              (0 runtime dependencies)
├── tsconfig.json             (lib: ["ES2022"], types: [] — strict zero-DOM/zero-Node)
├── README.md
└── src/
    ├── env.d.ts
    ├── index.ts
    ├── sim/                  (materials, tiles, recipes, ledger, economy, character, worldgen, world)
    ├── persist/              (storage, serialize, save)
    ├── adapters/             (coordinates, spatial, browserStorage)
    └── tests/                (selftest.ts — T0, T1–T7, T9–T17)
```

---

## 4. Original vs. Extracted Test Results (`RUN` — Measured on Node `v22.24.0`)

| Test Suite | Original Dimensius (`3725fc6`) | Extracted `@newportriver/simulation-core` | Result |
| :--- | :--- | :--- | :--- |
| Dimensius `T0, T1–T7, T9–T17` (17 tests incl. 10,000-action stress) | **17/17 PASS** (`0.9 s` stress) | **17/17 PASS** (`1.47 s` full Vitest run) | **100% Equivalent** |
| Side-by-Side Differential Run (`seed: newport-cross-compat-2026`) | `ledger: 4245db87:13`, `mods: 46a2920d` | `ledger: 4245db87:13`, `mods: 46a2920d` | **Bit-for-Bit Identical** |
| Strict Zero-DOM Typecheck (`npm run typecheck:sim`) | N/A | **PASS** (`0` errors) | **Verified Independent** |
| Canonical Coordinates & Spatial 3D (`tests/coordinates-spatial.test.ts`) | N/A | **5/5 PASS** | **Verified** |
| TerraTrade Security Hardening (`tests/security-hardening.test.ts`) | N/A | **6/6 PASS** | **Verified** |
| TerraTrade Typecheck (`npm run lint`) & Build (`npm run build`) | Pre-M1 Baseline: **PASS** | Post-M1: **PASS** | **Zero Build Regression** |

*(Note: Dimensius `T8` is a browser portrait/landscape viewport rotation test and was not executed in headless Node; recorded honestly as `NOT VERIFIED` in this Node run.)*

---

## 5. Material Conservation Results
* **18 Materials / 9 Chemical Elements (`O, Si, Al, Fe, Ca, C, H, Cu, Na`)**: All 18 materials sum strictly to `1,000,000` ppm; all 6 recipes conserve every chemical element to `0 mg`.
* **10,000-Action Stress Test (`T16`)**: `8,311` accepted (`dig 3,408 · build 1,616 · dump 365 · craft 1,911 · demolish 1,011`), `1,689` refused (`1,362` deliberate invalid/replayed/forged transactions); **20 periodic + final full `verify()` checks: `0` element discrepancies, `0` category mismatches, `0` structure stock mismatches**.
* **Demolition Accounting (`T3`)**: Exact recovery + waste equality across all 6 structures (e.g., Wood Wall `17 + 3 = 20 kg`, Stone Wall `36 + 4 = 40 kg`, Brick Wall `16.8 + 7.2 = 24 kg`, Furnace `68 + 12 = 80 kg`, Iron Door `12.35 + 0.65 = 13 kg`).

---

## 6. Financial Conservation Results
* **Genesis Capital**: `100,000,000 µDIM` (`100.00 DIM`, simulated reference `$100.00`) preserved intact in `treasury:genesis` (`GENESIS_MICRO_DIM === GENESIS_MICRO`).
* **Protection & Separation (`T14`)**: `treasury:genesis` debits rejected; `redeemable:` and `external:` credits rejected; discovering 9 chunks worth `$983.96` reference valuation created `$0.00` currency (`0` financial discrepancies).
* **TerraTrade Server Minting Removed**: `server.ts` no longer initializes `currency: 1000` on `join`, and prototype `trade` events return `settled: false` rather than emitting `tradeExecuted`.

---

## 7. Historical Save Compatibility Results
* **Cross-Implementation Save Import (`RUN`)**: A `dimensius-backup` v1 JSON bundle exported by the **untouched original Dimensius (`3725fc6`)** was imported directly into `@newportriver/simulation-core`'s `SaveManager.importBundle()`.
* **Verification**: Restored world passed `verify()` with `0` ledger, money, or structure errors, matching original `totalMassMg = 1,089,300,000,000 mg`, `moneyTotal = 100,000,000`, `ledgerFingerprint = 4245db87:13`, and `modsFingerprint = 46a2920d`.
* **Fault/Conflict/Corruption Tests (`T11–T13`)**: Interrupted writes leave rev 1 intact; conflicting devices never silently merge; single-digit corruption rejected cleanly with checkpoint recovery.

---

## 8. Security Regression Results (`6/6 PASS`)
* **Authentication (`SEC-AUTH`)**: Valid RS256 Firebase ID tokens accepted and mapped to deterministic permanent `chr_` IDs; missing, expired, wrong-audience, wrong-issuer, and signature-tampered tokens rejected.
* **CORS (`SEC-CORS`)**: Wildcard `*` removed; `localhost:3000` & `APP_URL` allowed; untrusted cross-origin callers rejected.
* **Movement Anti-Cheat (`SEC-MOVE`)**: Normal moves accepted; `NaN`, out-of-bounds, spam bursts (`<25 ms`), and `400 m` teleport attempts rejected with authoritative position reconciliation.
* **Trade Idempotency & Non-Settlement (`SEC-TRADE`)**: Malformed payloads rejected; replayed `txId` rejected as `duplicate_transaction`; valid prototype trade requests explicitly return `settled: false, code: "settlement_not_enabled"` (never emitting `tradeExecuted`).
* **Secret Hygiene (`SEC-SECRETS`)**: `GEMINI_API_KEY` removed from client `vite.config.ts` `define`; Alpaca credential inputs removed from `src/App.tsx` Settings modal.
* **Behavior Changes Documented**: Unauthenticated Socket.io clients can no longer connect without a valid Firebase ID token; `trade` Socket events now receive `tradeRejected` instead of a simulated `tradeExecuted` echo; `Settings` no longer displays Alpaca key input boxes.

---

## 9. Existing Functionality Preserved
* TerraTrade 3D Three.js scene, Cannon-es physics (`src/game/engine.ts`), Google Firebase Auth login, Survival Vitals HUD, resource node gathering (`E`), mobile touch joystick, docked 9-slot hotbar, `/build` console command, and sidebar modals remain intact and build cleanly.
* Dimensius `src/sim/` core and `SaveManager` behavior remain 100% preserved and verified equivalent.

---

## 10. Remaining Defects & Risks
1. **Production `firestore.rules` & `firebase-blueprint.json` (Deferred per M1 Restriction)**: Still permit cross-user `users/{uid}` reads and client writes to `currency`/`inventory`; requires explicit authorization in M3 before production deployment.
2. **Pre-existing Dimensius Open Issues (`BUGLOG.md`)**: `DIM-M1-001` (water hydrology), `DIM-M1-002` (topsoil deposit), `DIM-M1-003` (Imperial/Metric units), `DIM-M1-006` (tools), `DIM-M1-007` (structures on floors — spatial validator built, world wiring deferred to M2), `DIM-M1-008` (pinch-to-zoom).
3. **Server Session Persistence**: `server.ts` still holds active player positions in RAM (`session_ephemeral_m1`) until M3 authoritative DB persistence.
4. **Transitive `npm audit` Advisories**: 23 pre-existing transitive advisories (e.g., `vite`, `socket.io-parser`, `ws`, `protobufjs`, `proxy-addr`, `postcss`) + missing `LICENSE` file in `NewportRiver/Tradecraft` `main` + unused `motion` / `@google/genai` packages in `package.json`.
5. **Physical Android Hardware & Browser Rotation (`T8`, `AT-13`)**: `NOT VERIFIED` yet; scheduled for M2 physical device pass.

---

## 11. Rollback Instructions

### Pre-M1 TerraTrade Baseline SHA-256 Checksums (Captured in M1-A)
```text
46f5ef1a753ce1ad  package.json
2063d1c10857e3e3  server.ts
36dc668d5acdd80c  vite.config.ts
e93e15c3794e43a1  tsconfig.json
b5a1b4bb457eded1  index.html
be246d55877dafd5  firestore.rules
1687e347427991cd  firebase-blueprint.json
98fbf6104d1c8f9a  src/App.tsx
87e8f153597bdf85  src/types.ts
1f17eda0f26510ab  src/firebase.ts
4fe3b9887447436f  src/game/engine.ts
```
### Rollback Procedure
1. **If synced into a Git integration branch (`integration/m1-simulation-extraction`)**: Switch back with `git checkout main` (zero changes touched `main` or production Firestore).
2. **In-place workspace rollback**:
   * Delete new M1 directories/files: `packages/simulation-core/`, `src/server/security.ts`, `tests/`, and the 5 new M1-E markdown reports (`DIMENSIUS_SOURCE_AUDIT.md`, `COMPONENT_REUSE_MATRIX.md`, `SCHEMA_RECONCILIATION.md`, `INTEGRATION_GAP_ANALYSIS.md`, `M1_REVIEW_REPORT.md`).
   * Restore `server.ts`, `vite.config.ts`, `tsconfig.json`, `package.json`, `src/game/engine.ts`, and `src/App.tsx` from baseline commit `615ffa4` (plus v1.5.0 survival additions) and run `npm install && npm run build`.

---

## 12. Proposed M2 Implementation Sequence (Awaiting Authorization)
1. **M2-A (`GEN_VERSION = 2` Newport River `32×32` World Fixture)**: Add non-breaking `GEN_VERSION = 2` (composed of `2×2` `CHUNK=16` chunks) with soil/stone strata, negative-Z river water depth, trees, starter multi-layer shelter, and terrain deposit (`DIM-M1-002`) + Metric/Imperial unit formatter (`DIM-M1-003`) while keeping `GEN_VERSION = 1` & `T0–T17` 100% green.
2. **M2-B (Multilayer Non-Cubic Structures)**: Connect `SpatialIndex3D` into `World` to support persistent structure UUIDs and walls/doors placed on constructed floors (`DIM-M1-007`, `DIM-M1-009`) with exact `BigInt` `recoverBps` demolition accounting.
3. **M2-C (Dual-Renderer Viewport Host)**: Mount Dimensius's Phaser `3.90.0` 2D pixel-art renderer (`simToPhaser2D` + Z-slice) alongside a refactored Three.js 3D view adapter (`simToThree` + Overhead/3rd-Person/1st-Person cameras) behind a zero-duplication `PerspectiveManager`.
4. **M2-D (Section 16 Acceptance Verification)**: Execute and record all 13 PoC acceptance tests (`AT-01` through `AT-13`), including physical Android & Desktop performance telemetry, before requesting M3 approval.
