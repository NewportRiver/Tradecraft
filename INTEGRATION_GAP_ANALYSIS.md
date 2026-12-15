# TerraTrade — Dimensius Integration Gap Analysis (`M1-E`)

**Developer:** Newport River Company  
**Milestone:** M1 Review Gate  
**Purpose:** Identify exact verified gaps remaining between the completed M1 foundation and the M2 `32×32` Dual-Perspective PoC / M3–M5 Unified Civilization Simulation.

---

## 1. Completed in M1 (Closed Gaps)

| Gap Closed in M1 | Verified Artifact & Evidence |
| :--- | :--- |
| Shared pure-TS simulation package | `packages/simulation-core` (`@newportriver/simulation-core`): compiles under strict zero-DOM/zero-Node `tsconfig.json`; 17/17 Dimensius `T0, T1–T7, T9–T17` tests pass; 100% side-by-side fingerprint parity with original Dimensius commit `3725fc6`. |
| Canonical coordinate & orientation specification | `packages/simulation-core/src/adapters/coordinates.ts`: `East=+X, North=+Y, Elevation=+Z`, clockwise yaw `0°=N/90°=E/180°=S/270°=W`, Three.js/Phaser/UE5/WGS84 adapters verified by Vitest. |
| Lightweight non-cubic 3D spatial occupancy core | `packages/simulation-core/src/adapters/spatial.ts`: verified arbitrary non-cubic dimensions (`<1m` and `>1m`), negative Z, multi-floor slicing, and walls placed cleanly on constructed floors. |
| TerraTrade Socket.io authentication & validation | `src/server/security.ts` + `server.ts`: RS256 Firebase ID token verification, CORS allowlist, permanent `charId` binding, anti-teleport movement validation, zero currency minting on join, duplicate-txId rejection, and explicit refusal to settle prototype trades. |
| Client secret hygiene & lifecycle cleanup | `vite.config.ts` (`GEMINI_API_KEY` define removed), `src/App.tsx` (Alpaca inputs quarantined, immutable inventory update fixed, auth token passed to Socket.io, unmount cleanup added), `src/game/engine.ts` (`dispose()`, 20Hz move throttle, `reconcilePosition()`). |

---

## 2. Verified Remaining Gaps (Prioritized for M2–M5)

### A. Gaps Blocking M2 (`32 × 32` Shared 2D/3D Proof of Concept)
1. **Dual-Renderer Viewport Integration**: TerraTrade currently renders only Three.js (`src/game/engine.ts`), while Dimensius's Phaser `3.90.0` 2D pixel-art renderer (`scene.ts`, `art.ts`) has not yet been mounted alongside it under a `PerspectiveManager`.
2. **TerraTrade 3D Decoupling from Local State**: `src/game/engine.ts` still generates 50 random boxes + 30 random resource nodes locally via `Math.random()` instead of rendering `@newportriver/simulation-core` chunk snapshots (`2×2` chunks = `32×32`) through `simToThree`.
3. **Simulation Core v2 Non-Cubic & Elevation Extension**: `World` in `packages/simulation-core/src/sim/world.ts` still stores a flat 2D `[floor, block]` pair per tile (1 block per tile — `DIM-M1-007` still OPEN until M2 connects `SpatialIndex3D` and multi-layer `StructureEntityV2` + `GEN_VERSION = 2` Newport River elevation/water depth).
4. **Terrain Deposit / Fill (`DIM-M1-002`) & Unit Display Toggle (`DIM-M1-003`)**: Needed to complete round-trip material return and Imperial/Metric display parity.
5. **Physical Android Performance Measurement (`AT-13`)**: Neither Dimensius nor TerraTrade has yet recorded measured frame-rate/memory benchmarks on physical Android hardware.

### B. Gaps Blocking M3 (Authoritative Persistent Multiplayer)
6. **Server-Authoritative Simulation Execution**: `server.ts` currently validates auth/movement/trade hygiene, but does not yet run `World` + `Ledger` authoritatively on the server or broadcast chunk deltas (`dig`, `build`, `demolish`, `craft`).
7. **Server Restart Persistence**: `server.ts` session player state is still in-memory (`session_ephemeral_m1`), and TerraTrade client-gathered inventory/vitals are not persisted via an authoritative backend store.
8. **Production Firestore Rules & Blueprint Cleanup (Requires Explicit Authorization)**: Deployed `firestore.rules` still allows `isAuthenticated()` cross-user reads and owner client writes to `currency`/`inventory`; `firebase-blueprint.json` still lists legacy `alpacaApiKey`/`alpacaSecretKey` and `inventory: string[]`.
9. **Spatial Interest Management & Reconciliation**: `server.ts` still broadcasts `playerMoved` globally instead of scoping to subscribed chunk rooms.

### C. Gaps Blocking M4–M5 (Civilization Economy, Hydrology & Regional Scale)
10. **Bounded Conservative Tile Hydrology (`DIM-M1-001`)**: Water depth, connected lakebed refill, deposition, and structure barriers.
11. **Tool Requirements & Directional Harvesting (`DIM-M1-006`, `DIM-M1-010`) + Pinch-to-Zoom (`DIM-M1-008`)**.
12. **Newport Sanctuary, Parcels, Non-Teleporting Logistics & DIM Exchange**: Wiring `RegionalFactors`, `OwnerRecord`, `MoneyLedger`, and physical storage containers to replace static Market/Base/Defense modals.
13. **Dependency Hygiene & Transitive Security Advisories**: Root `package.json` still contains unused duplicate `motion` and `@google/genai`, lacks a root `LICENSE` file in `NewportRiver/Tradecraft`, and `npm audit` flags 23 pre-existing transitive advisories (`vite`, `socket.io-parser`, `ws`, `protobufjs`, `proxy-addr`, `postcss`) requiring a planned dependency upgrade pass.
14. **3D Visual Fidelity & Regional Worker Partitioning**: `InstancedMesh` batching, Draco/Basis GLB pipeline, Web Workers, Newport NC licensed GIS/DEM ingestion, and atomic two-phase cross-region transfers.
