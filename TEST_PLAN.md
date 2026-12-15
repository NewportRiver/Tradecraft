# TerraTrade — Dimensius Integration Test Plan

> **DOCUMENT STATUS: M1 VERIFIED — AT M1 REVIEW GATE (v0.3)**  
> Reconciled against Dimensius's automated acceptance suite (`src/tests/selftest.ts`), extracted `@newportriver/simulation-core`, and executed M1 Vitest verification suites (`tests/simulation-equivalence.test.ts`, `tests/coordinates-spatial.test.ts`, `tests/security-hardening.test.ts`).  
>
> **Evidence Tags:**  
> - `[RUN — PASS]` — Executed directly during M1-A / M1-D with measured outputs (`M1_REVIEW_REPORT.md`).  
> - `[NOT VERIFIED]` — Browser/hardware-specific test not executed in headless Node.js (e.g., `T8` viewport rotation, physical Android `AT-13`).  
> - `[PENDING M2+]` — Scheduled for M2+ implementation milestones (not yet executed).

---

## 1. Testing Principles & Baseline Preservation

1. **Preserve Dimensius `T1–T17` Baseline (`[VERIFIED: DIMENSIUS]`)**: Dimensius already ships 17 automated in-game acceptance tests in `src/tests/selftest.ts` (including a 10,000-action element-conservation stress test, atomic fault-injection rollback, conflict-aware cloud saves, and corrupted-save rejection). **All 17 tests MUST continue to pass at 100% throughout M1–M5.**
2. **Zero-Tolerance Elemental & Financial Conservation**: Every assertion compares exact `BigInt` / integer base units (`mg`, `mL`, `mm`, `ea`, `µDIM`) and all 9 chemical elements (`O, Si, Al, Fe, Ca, C, H, Cu, Na`) with `0` discrepancy.
3. **Honest Measurement Reporting**: Following Dimensius's `DIM-TES-001_acceptance.md` standard, every result is labeled `RUN` (actually executed with measured numbers) or `NOT VERIFIED` (never extrapolated from desktop Chromium to physical Android hardware).

---

## 2. Six-Stage Integration Testing Sequence

| Stage | Milestone | Test Suite | M1 Verification Status | Gate Requirement |
| :--- | :--- | :--- | :--- | :--- |
| **Stage 0: Dimensius Baseline & Extracted Core Equivalence** | M1 | `tests/simulation-equivalence.test.ts` + differential test vs `3725fc6` | **`[RUN — PASS]`** (17/17 headless `T0, T1–T7, T9–T17` PASS on both original & extracted; 10,000 actions = `0` discrepancies; v1 save cross-import identical; `T8` `[NOT VERIFIED]` headless) | 17/17 pass in Node.js with zero DOM/Phaser/Three.js imports (`npm run typecheck:sim` = 0 errors). |
| **Stage 1: Canonical Coordinates, Clockwise Yaw & 3D Spatial Occupancy** | M1 | `tests/coordinates-spatial.test.ts` | **`[RUN — PASS]`** (All coordinate, clockwise yaw `0°=N/90°=E/180°=S/270°=W`, Three.js/Phaser/UE5/WGS84, and non-cubic `SpatialIndex3D` tests pass) | 100% pass on adapters and non-cubic multilayer collision/placement. |
| **Stage 2: Security & Persistence Hardening** | M1 & M2-2 | `tests/security-hardening.test.ts` | **`[RUN — PASS]`** for server auth/CORS/permanent `charId`/anti-teleport/no-minting/non-settling trade/bundle secret hygiene; Firestore rules `SEC-01/02` **`[PENDING M2-2]`** (prod rules untouched in M1) | Unauthenticated sockets rejected; anti-teleport enforced; zero client secrets in `dist/`. |
| **Stage 3: 32 × 32 PoC Functional Parity (`AT-01..AT-12`)** | M2 | `poc-parity.e2e.test.ts` | **`[PENDING M2]`** | All 12 functional 2D/3D parity, gathering, non-cubic wall building, demolition recovery/waste, save/reload, and perspective-switch tests pass. |
| **Stage 4: Physical Android & Desktop Benchmarks (`AT-13`)** | M2 & M5 | `perf-benchmark` harness | **`[NOT VERIFIED]`** (Deferred to M2-5) | Real measured FPS, frame-time p95, JS heap, draw calls, and network bytes/sec on both Desktop Chrome and physical Android Chrome. |
| **Stage 5: Authoritative Multiplayer & Regional Scaling** | M3–M5 | `multiplayer-regional.test.ts` | **`[PENDING M3+]`** | Simultaneous 2D mobile + 3D desktop live play, server restart recovery, non-teleporting logistics, and zero-duplication cross-region handoffs. |

---

## 3. Stage 0 — Preserved Dimensius Baseline Suite (`T1–T17`) `[VERIFIED: DIMENSIUS]`

All 17 existing tests from `Dimensius/src/tests/selftest.ts` are retained as mandatory CI regression checks:
* **T1–T4**: Terrain-to-bag gathering (`530 kg` across 11 blocks), bag-to-structure construction, demolition recovery + waste to the milligram across all 6 structures, and 6 element-balanced crafting/recycling recipes (with furnace proximity enforcement).
* **T5–T7**: Save/load exact equality (`ledger.fingerprint()` + `modsFingerprint()`), revisit chunk non-regeneration (50 chunks away × 20 unload/reload cycles), and 700× repeated-dig / transaction-replay anti-duplication.
* **T8**: Viewport rotation state preservation (portrait ↔ landscape with open UI panel & selected tile).
* **T9–T14**: Constituent element conservation (rejecting same-mass-wrong-element frauds & 1 mg recipe imbalance), fault-injected pre-commit & mid-commit atomic rollback, interrupted save recovery, simulated cloud conflict checkpointing, single-bit save corruption detection, and `$100.00` protected genesis capital isolation (`$0.00` redeemable).
* **T15–T17**: Deterministic `GEN_VERSION=1` chunk generation & single-discovery invariant, 10,000-action mixed stress test (`0` discrepancies + save/load round-trip), and chunk generation speed measurement.

---

## 4. Stage 1 — New Canonical Coordinates, Units, Geometry & Dimensius Bug Regressions

| Test ID | Requirement / Bug Covered | Assertions |
| :--- | :--- | :--- |
| **UNIT-COORD-01** | Canonical (`+X East, +Y North, +Z Up`) ↔ Three.js (`+X, +Z, -Y`) | Exact round-trip to `1 mm` across fractional and negative `z` (`z = -15.250 m`); rotation matrix `det === +1`. |
| **UNIT-COORD-02** | Canonical ↔ Dimensius Phaser 2D (`+X East, +Y South`, `TS = 16`) | Exact round-trip verifying Y-axis inversion (`simToPhaser2D({x:4, y:7}).wy === -112`); facing `(0, +1)` North maps strictly to Dimensius sprite row `1 (North)` and `(0, -1)` South to `0 (South)`. |
| **UNIT-COORD-03** | WGS84 Newport, NC Origin + GPU floating origin | Local ENU round-trip error `< 1 mm` within `±50 km`; camera-relative subtraction keeps Three.js vertex coordinates `< 1,000 m`. |
| **UNIT-UNIT-01** | Metric internal + Metric/Imperial display (`DIM-M1-003`) | Formatting `mg`, `mL`, `mm`, `ea` in Metric (`kg/L/m`) and Imperial (`lb/gal/ft-in`) never alters stored integers; exact NIST factors applied. |
| **UNIT-MATH-01** | Integer overflow protection & `BigInt` serialization | Values `> Number.MAX_SAFE_INTEGER` and large `qty * recoverBps` calculations execute cleanly in `BigInt` without precision loss; negative physical lots throw; JSON serialization uses canonical base-10 strings. |
| **UNIT-MATH-02** | Zero-loss rounding across prime & bps splits | For any integer mass `Q` and `recoverBps ∈ [0..10000]`, `recovered + waste === Q` (`BigInt` exact equality); financial fee splits sum to `0n`. |
| **REG-M1-002** | Dimensius `DIM-M1-002` (Topsoil return to terrain) | Digging `30 kg` topsoil and depositing it back onto terrain restores terrain mass by `30,000,000 mg` with `0 mg` lost and `0` element drift. |
| **REG-M1-007** | Dimensius `DIM-M1-007` & `DIM-M1-009` (Multilayer non-cubic construction) | Placing a `PLANK_FLOOR` (`floor` layer) and then placing a non-cubic `200 mm × 1000 mm × 2600 mm` `WOOD_WALL` (`wall` layer) on the same tile succeeds; demolishing the wall leaves the floor intact and accounts for exact wall recovery + waste. |
| **REG-M1-001** | Dimensius `DIM-M1-001` (Water depth & hydrology — M4) | Extracting `waterVolumeMl` from a river tile lowers depth/triggers bounded conservative refill from connected river tiles while keeping total chunk water mass invariant (`ΔwaterMg === 0n`). |

---

## 5. Stage 3 & 4 — Section 16 Proof-of-Concept Acceptance Tests (32 × 32 World)

All 13 Section 16 acceptance tests are mandatory exit criteria for **Milestone M2**:

| ID | Acceptance Test | Execution Steps | Objective Pass Criteria |
| :--- | :--- | :--- | :--- |
| **AT-01** | **Load identical world data in both perspectives** | Boot seeded `32 × 32` (`2×2` chunks) Newport River world in Phaser 2D and Three.js 3D. | Both renderers consume identical `ChunkSnapshot` checksum: 1,024 tiles, soil/stone strata, negative-Z river water depth, trees, starter shelter, and player match 100%. |
| **AT-02** | **Gather a resource in 2D** | In Phaser 2D view, move within `reachTiles(attrs)` of a tree/stone node and execute `dig/extract`. | Exact integer `mg` moves from `terrain:<cx>,<cy>` to `inv:<charId>`; element totals remain `Δ === 0n`. |
| **AT-03** | **Verify the terrain change in 3D** | Switch to Three.js 3D view at the same canonical coordinate. | Same tree/stone node is depleted/removed and terrain elevation/stratum reflects the exact 2D change. |
| **AT-04** | **Verify identical inventory quantities** | Compare `inv:<charId>` across 2D HUD, 3D HUD, and `world.ledger`. | Exact `BigInt`/integer equality for every lot (`mg`/`mL`/`mm`/`ea`), regardless of Metric/Imperial display toggle. |
| **AT-05** | **Verify consistent character coordinates** | Walk in 2D to fractional `(14.375, 19.625, surfaceZ)`, switch to 3D, walk in 3D, switch back to 2D. | Canonical `(xMm, yMm, zMm)` drift === `0 mm`; Three.js and Phaser world positions match their respective adapters exactly. |
| **AT-06** | **Construct a wall in 3D** | In Three.js 3D view, construct a non-cubic wall (`200 mm × 1000 mm × 2600 mm`) on top of ground or `plank_floor`. | Required `planks`/`granite` deducted from `inv:<charId>` into `struct:<cx>,<cy>`; persistent `StructureEntityV2.id` created; zero free creation. |
| **AT-07** | **Verify the wall in 2D** | Switch to Phaser 2D overhead view (matching `floorIndex`). | Wall renders at identical canonical coordinate, dimensions, orientation, and `StructureEntityV2.id`. |
| **AT-08** | **Demolish the wall** | Execute `demolish` on the wall's `StructureEntityV2.id` from either perspective. | Wall removed from both renderers, tile occupancy, and `struct:<cx>,<cy>`. |
| **AT-09** | **Account for recovered materials and waste** | Inspect `inv:<charId>`, `waste:world`, and the demolition ledger tx. | `recoveredMg + wasteMg === wallContainedMg` (exact `BigInt` equality; all 9 chemical elements balanced). |
| **AT-10** | **Save and reload the world** | Save via `SaveManager` v2, reload browser / restart server, deserialize world. | `ledger.fingerprint()` and `modsFingerprint()` match pre-save identically; `world.verify().ok === true`. |
| **AT-11** | **Verify zero material discrepancies** | Run `world.verify()` after initial load, AT-02, AT-06, AT-08, and AT-10 reload. | `0` element errors, `0` category mismatch errors, `0` structure stock mismatches, `0` money ledger errors. |
| **AT-12** | **Perspective switching does not duplicate assets** | Rapidly toggle 2D ↔ 3D Overhead ↔ 3D 3rd-Person ↔ 3D 1st-Person 20× while moving and holding inventory. | Inventory mass, lot count, `StructureEntity` count, `MoneyLedger` total, WebGL context count, and listener count stay strictly invariant. |
| **AT-13** | **Measure Android and desktop performance** | Run 60-second gather/build/walk/switch benchmark on Desktop Chrome AND a physical Android browser. | Record actual measured avg FPS, 1% low FPS, p95 frame time, JS heap delta, draw calls, and socket bytes/sec (clearly marking any unmeasured device `NOT VERIFIED`). |

---

## 6. Stage 2 & 5 — Security, Anti-Cheat & Cross-Perspective Multiplayer Tests

| Test ID | Target Risk (`INTEGRATION_PLAN.md`) | M1 Status | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **SEC-01** | `R-02` (`firestore.rules`) | **`[PENDING M2-2]`** (prod rules untouched in M1) | Client attempting direct `updateDoc` on `currency`, `inventory`, or `vitals` is **DENIED** by Firestore rules. |
| **SEC-02** | `R-03` (`firestore.rules:16`) | **`[PENDING M2-2]`** (prod rules untouched in M1) | User B attempting `getDoc` on User A's private profile/ledger is **DENIED**. |
| **SEC-03** | `R-02` (`server.ts`, `src/server/security.ts`) | **`[RUN — PASS]`** (`tests/security-hardening.test.ts`) | Socket.io connection without valid RS256 Firebase ID token is **REJECTED** before `join`; permanent `charId` bound to verified `uid`. |
| **SEC-04** | `R-02` (`server.ts`, `src/server/security.ts`) | **`[RUN — PASS]`** (`tests/security-hardening.test.ts`) | Client teleporting beyond server speed bounds or emitting unauthorized `modifyWorld`/unbacked `trade` is **REJECTED** (`moveRejected`, `worldModifyRejected`, `tradeRejected` with `settled: false`). |
| **SEC-05** | `R-03` (`vite.config.ts`, `App.tsx`) | **`[RUN — PASS]`** (`tests/security-hardening.test.ts` + build check) | Static check confirms `GEMINI_API_KEY` define removed from `vite.config.ts` and Alpaca credential inputs quarantined from `App.tsx`. |
| **MP-01** | Cross-Device 2D + 3D Live Sync | **`[PENDING M2/M3]`** | Android 2D player and Desktop 3D player connect to the same authoritative `32×32` chunk; actions by either appear in real time for both, survive server restart, and conserve all 9 chemical elements (`Δ === 0n`). |
| **MP-02** | Law 8 Non-Teleporting Logistics (M4) | **`[PENDING M4]`** | Settling a DIM trade transfers `µDIM` atomically (`Σ === 0n`) while leaving physical goods at the seller's canonical container coordinate until physically transported. |
