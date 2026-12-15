# `@newportriver/simulation-core`

Renderer-independent TypeScript simulation core extracted from **Dimensius** (`NewportRiver/Dimensius`, branch `feature/tesana-milestone-001`, commit `3725fc629f6b41be37fcee08edcfa86de587911f`).

## Provenance & Behavioral Equivalence (M1-B)
This M1 extraction prioritizes **100% behavioral equivalence** with Dimensius Milestone 1 over architectural modernization:
- Preserves 9-element chemical conservation (`O, Si, Al, Fe, Ca, C, H, Cu, Na`) in integer PPM with `BigInt` verification.
- Preserves the 18-material catalog, 6 balanced recipes, lot provenance (`mat#origin`), atomic staged `Ledger`, actor:sequence replay protection, fault-injection rollback, FNV-1a fingerprinting, `recoverBps` demolition accounting, `MoneyLedger` (`$100.00` / `100,000,000` protected genesis capital), `RegionalFactors`, `CHUNK = 16`, `GEN_VERSION = 1`, `SaveManager`, and `T0, T1–T7, T9–T17` acceptance tests.
- Zero runtime dependencies: independent of Phaser, Three.js, React, Browser DOM, Firebase, Cannon-es, Rapier, and Node-specific APIs.

## Additive M1 Modules (Non-Breaking)
- `src/adapters/coordinates.ts` — Approved canonical coordinate system (`East = +X`, `North = +Y`, `Elevation = +Z`, clockwise yaw `0°=N / 90°=E / 180°=S / 270°=W`) with explicit converters for Phaser 2D (preserving Dimensius sprite orientation), Three.js, Unreal Engine 5, and WGS84 local ENU regional origins.
- `src/adapters/spatial.ts` — Lightweight renderer-independent 3D spatial occupancy and bounding-volume collision foundation supporting arbitrary non-cubic dimensions (`< 1 m` or `> 1 m`), negative elevations, multi-floor layers, structures placed on floors, and construction validation.
- `src/adapters/browserStorage.ts` — Browser `localStorage` implementation of `StorageAdapter` isolated outside the pure core.
