# Open-World Survival Verification & Test Plan (SURVIVAL-R001)

> **DOCUMENT STATUS: PRELIMINARY RESEARCH DRAFT (v0.1 — Coordinated with `TEST_PLAN.md` v0.3)**  
> **Developer:** Newport River Company  
> **Testing Discipline:** Preserves 100% of Dimensius `T0, T1–T7, T9–T17` non-regression tests and Section 16 `AT-01..AT-13` acceptance tests. Every future test execution MUST report `RUN` (with exact measured numbers) or `NOT VERIFIED` (never extrapolating headless Node or desktop Chrome to physical Android hardware).

---

## 1. Non-Negotiable Survival Test Invariants

1. **Law 1 Biological, Thermal & Durability Conservation (`0 mg` Drift)**:
   * Eating food, drinking water, burning campfire/furnace fuel, wearing down/scrapping tools, and harvesting wildlife MUST conserve all 9 chemical elements (`O, Si, Al, Fe, Ca, C, H, Cu, Na`) to exact `0 mg` (`BigInt` verified via `world.verify()`).
   * Physical waste (`waste:world`, `waste:bio`, `ash`, `slag`, `sawdust`) MUST remain accounted separately from mathematical rounding remainders.
2. **Law 2 Financial Integrity (`0 µDIM` Drift)**:
   * Survival professions, storage rentals, medical clinic fees, hauling wages, and regional market transactions MUST keep `Σ balances === GENESIS_MICRO_DIM` (`100,000,000 µDIM`) with `treasury:genesis` intact and `0` external settlement.
3. **Perspective Parity (`2D` ≡ `3D Overhead` ≡ `3D 3rd-Person` ≡ `3D 1st-Person`)**:
   * Switching perspectives during active survival play (gathering, building, swimming, resting, eating, hauling) MUST produce `0 mm` coordinate drift, `0` duplicated items/structures, `0` double-ticked vital decay, and identical `reachTiles(attrs)` & movement speeds.
4. **Sanctuary & Offline Protection Integrity**:
   * PvP attacks, unauthorized structure demolition, and offline raiding MUST be rejected server-side inside sanctuary boundaries and against offline-protected characters.

---

## 2. Survival Test Matrix by Milestone (`S-M2` through `S-M5`)

| Test ID | Target Milestone | Category | Test Scenario & Objective Pass Criteria |
| :--- | :---: | :--- | :--- |
| **SURV-M2-01** | `S-M2` | 1P/3P/2D Camera & Yaw Parity | Rotate character to `0° (N)`, `90° (E)`, `180° (S)`, `270° (W)` across 1P Three.js, 3P Three.js, and 2D Phaser; assert `canonicalYaw` and look ray match within `0°` and pitch clamps strictly to `[-85°, +85°]`. |
| **SURV-M2-02** | `S-M2` | Atomic Ghost Building Placement | Preview wall on top of `plank_floor` (`SpatialIndex3D`); verify green preview → atomic commit deducts exact `mg` and registers persistent deterministic `structureId`. Force collision/insufficient stock/out-of-reach → verify red preview, rejected commit, **`0 mg` consumed**, and `0` orphaned structures. |
| **SURV-M2-03** | `S-M2` | Throttled Cross-Perspective Targeting | Verify 2D click/tap and 3D crosshair raycast resolve identical interactable target IDs and reject any interaction beyond `reachTiles(attrs)`. |
| **SURV-M3-01** | `S-M3` | Authoritative Integer Vitals & Law 1 Metabolism | Run 3,600 simulated survival ticks (1 hr) with eating/drinking; assert integer `permille` bounds `[0..1000]`, zero client override capability, and exact `mg` elemental transfer from `inv:<charId>` to `env:atmosphere` + `waste:bio` (`world.verify().ok === true`). |
| **SURV-M3-02** | `S-M3` | Multiplayer-Safe Bed Rest (No Time Skip) | Player A sleeps in sheltered bed while Player B remains active; verify Player A's `fatiguePermille` & `healthPermille` recover at sheltered rate while global `worldTimeMs` advances strictly monotonically (`Δclock_skip === 0`). |
| **SURV-M3-03** | `S-M3` | Swimming & Underwater Oxygen | Enter negative-Z Newport River channel (`depthMm > chestDepthMm`); verify `posture === 'swimming'/'submerged'`, `oxygenPermille` depletion, drowning health drain at `0`, and full oxygen recovery on surfacing. |
| **SURV-M3-04** | `S-M3` | Tool Requirements, Durability & Recycling (`DIM-M1-006`) | Attempt mining granite bare-handed vs with `iron_pickaxe`; verify tool tier gating, exact `wearPerActionPermille` decrement, zero-durability refusal, and `BigInt` `recoverBps` scrap conservation (`recovered + waste === toolMassMg`). |
| **SURV-M3-05** | `S-M3` | Mass + Volume Encumbrance & Persistent Lockers | Attempt exceeding `carryCapMg` or `carryVolumeCapMl` (both rejected); transfer lots between `inv:<charId>` and `box:<structureId>`, restart server, reload, and verify exact `ledger.fingerprint()` equality. |
| **SURV-M3-06** | `S-M3` | Sanctuary & Offline Character Protection | Attempt PvP damage and structure demolition inside Newport Community Sanctuary (both rejected). Disconnect Player A, advance 10,000 ticks, verify `protectedOffline === true`, `healthPermille` did not drop to `0` from offline starvation, and owned structures remain untouched. |
| **SURV-M3-07** | `S-M3` | Distributed Single-Session Lease Anti-Duplication | Open two concurrent authenticated sockets for the same Firebase UID attempting simultaneous inventory transfers; verify lease rejects/evicts duplicate session with **`0` duplicated items** (`world.verify().ok === true`). |
| **SURV-M3-08** | `S-M3` | Client Prediction & 3-Tier Reconciliation | Simulate `120 ms` RTT + `5%` packet loss across 2D and 3D clients; verify smooth interpolation (`InterpolationManager`), snap correction on `>threshold` desync, and `0 mm` final divergence from authoritative server coordinates. |
| **SURV-M3-09** | `S-M3` | End-to-End Authenticated Socket.io + Firebase Emulator Security | Run live Socket.io client against `server.ts` + Firebase Auth/Firestore Emulators (distinguished from M1 unit tests): verify expired/forged tokens fail handshake, cross-user Firestore reads fail, and client direct writes to `currency`/`inventory` fail. |
| **SURV-M4-01** | `S-M4` | Thermal Exposure, Clothing & Campfire Combustion | Place character in cold rain/river (`wetnessPermille > 500`), verify hypothermia onset; equip insulated coat & light campfire; verify campfire consumes exact `wood` + `env:atmosphere` `oxygen` → `co2` + `ash` while raising local temperature (`0` element drift). |
| **SURV-M4-02** | `S-M4` | Medical Conditions & Waterborne Illness | Drink `untreated_river` water vs boiled `potable` water; verify illness risk/status application and exact consumption of crafted `bandage` / `clean_water` on treatment. |
| **SURV-M4-03** | `S-M4` | Ecological Wildlife & Single-Discovery Scavenging | Hunt wildlife and scavenge ruins across 50 chunk unload/reload cycles; verify Law 9 (scavenge sites never regenerate infinitely) and finite regional biomass accounting. |
| **SURV-M4-04** | `S-M4` | Non-Teleporting Boat/Handcart Freight (Law 8) | Load `500 kg` lumber into Newport River boat, settle `µDIM` sale on regional exchange, verify `µDIM` transfers atomically while physical lumber remains inside boat `box:<vehicleId>` until physically transported to buyer's dock. |
| **SURV-M5-01** | `S-M5` | 10,000-Action Survival + Economy Stress Test | Mixed concurrent stress run (gathering, eating, campfire burn, multilayer build/demolish, crafting, locker transfer, vehicle haul, `µDIM` trade, save/reload) verifying `0` element errors, `0` money errors, and measured server tick p95 `< 16 ms`. |
| **SURV-M5-02** | `S-M5` | Cross-Platform Desktop + Physical Android Benchmark | Measure FPS, 1% low, frame-time p95, JS heap, draw calls, perspective-switch latency, and bytes/sec on both Desktop Chrome AND physical Android Chrome (providing runnable manual checklist if physical device unavailable). |

---

## 3. Continuous Architectural Boundary & Asset Hygiene Gates

* **Zero-DOM Core Gate**: `npm run typecheck:sim` MUST continue to pass with `"lib": ["ES2022"], "types": []` after every survival module addition.
* **Dependency Boundary Gate**: Adopt Reference A's `dependency-cruiser` pattern in M2/M3 CI to automatically fail any PR that imports `three`, `phaser`, `cannon-es`, `react`, `firebase`, or `socket.io` inside `packages/simulation-core/src/sim/`.
* **Asset Provenance Gate**: Reject any binary art/model/audio addition lacking an entry in `THIRD_PARTY_LICENSE_REGISTER.md`.
