# Third-Party Notices

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Milestone:** M1.1 — Security and Infrastructure Stabilization

This file records third-party software attributions, upstream copyright notices, and resolved dependency licenses present in the M1.1 workspace.

---

## 1. Extracted Upstream Simulation Core (`packages/simulation-core/`)

The deterministic simulation core in `packages/simulation-core/` is derived from the **Dimensius** TypeScript simulation core and retains its original MIT license and copyright notice verbatim in `packages/simulation-core/LICENSE`:

- **Component:** Dimensius Simulation Core (`packages/simulation-core/src/sim/*`, `packages/simulation-core/src/persist/*`, `packages/simulation-core/src/tests/selftest.ts`)
- **Upstream Copyright:** `Copyright (c) 2025 Bart`
- **License:** MIT License (full text included in `packages/simulation-core/LICENSE`)
- **Modifications by Newport River Company:** Package extraction into `@newportriver/simulation-core`, renderer-independent coordinate/spatial adapter modules (`src/adapters/coordinates.ts`, `src/adapters/spatial.ts`), and approved M1 DIM denomination constant aliases (`MICRO_DIM_PER_DIM`, `GENESIS_MICRO_DIM`, `GENESIS_REFERENCE_USD`) without altering core deterministic algorithms or `MoneyLedger` conservation rules.

---

## 2. Direct Runtime Dependencies (`package.json` / `package-lock.json`)

| Package | Resolved Version | License | Role |
| :--- | :--- | :--- | :--- |
| `@tailwindcss/vite` | `4.2.2` | MIT | Tailwind CSS Vite plugin |
| `@types/three` | `0.183.1` | MIT | TypeScript definitions for Three.js |
| `@vitejs/plugin-react` | `5.2.0` | MIT | React Vite plugin |
| `cannon-es` | `0.20.0` | MIT | Physics engine |
| `clsx` | `2.1.1` | MIT | Conditional class utility |
| `dotenv` | `17.3.1` | BSD-2-Clause | Environment configuration loader |
| `express` | `4.22.3` | MIT | HTTP server framework |
| `firebase` | `12.11.0` | Apache-2.0 | Firebase client SDK (Auth) |
| `framer-motion` | `12.38.0` | MIT | UI animation library |
| `lucide-react` | `0.546.0` | ISC | Icon library |
| `react` | `19.2.4` | MIT | UI library |
| `react-dom` | `19.2.4` | MIT | React DOM renderer |
| `socket.io` | `4.8.3` | MIT | Authoritative WebSocket server |
| `socket.io-client` | `4.8.3` | MIT | WebSocket client |
| `tailwind-merge` | `3.5.0` | MIT | Tailwind class merge utility |
| `three` | `0.183.2` | MIT | 3D WebGL renderer |
| `vite` | `6.4.6` | MIT | Frontend bundler & dev server |

Removed unused M1 dependencies during M1.1-A: `@google/genai`, `motion`.

---

## 3. Direct Development Dependencies (`package.json` / `package-lock.json`)

| Package | Resolved Version | License | Role |
| :--- | :--- | :--- | :--- |
| `@types/express` | `4.17.25` | MIT | TypeScript definitions for Express |
| `@types/node` | `22.19.15` | MIT | TypeScript definitions for Node.js |
| `autoprefixer` | `10.4.27` | MIT | CSS vendor prefixing |
| `esbuild` | `0.27.7` | MIT | Programmatic server bundle builder (`scripts/build-server.mjs`) |
| `tailwindcss` | `4.2.2` | MIT | Utility CSS framework |
| `tsx` | `4.21.0` | MIT | TypeScript execution runner for dev |
| `typescript` | `5.8.3` | Apache-2.0 | TypeScript compiler & type checker |
| `vite` | `6.4.6` | MIT | Frontend build tool |
| `vitest` | `5.1.2` | MIT | Unit and integration test runner |

All transitive dependency licenses are recorded verbatim in `package-lock.json`.

---

## 4. External Research References (`SURVIVAL-R001` — Not Bundled)

The seven `SURVIVAL-R001` research documents preserved in this repository analyze external repositories (`webdevcody/survive-the-night-game`, MIT; `sevketbinali/3D-Survival-Game-Unity`, no open-source license / all rights reserved; see `THIRD_PARTY_LICENSE_REGISTER.md`) strictly for architectural research. **Zero source code, shaders, models, textures, audio, or binary assets from those repositories are included in this workspace.**
