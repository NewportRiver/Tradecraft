# M1-F Source Licensing & Third-Party Dependency Inventory

**Checkpoint Date:** 2026-12-15  
**Developer / Organization:** Newport River Company  

---

## 1. First-Party Repository Licensing & Distribution Authorization Status

| Source Repository / Package | Verified License State | Copyright / Notice | Distribution Status & Required Action |
| :--- | :--- | :--- | :--- |
| **`NewportRiver/Dimensius`** (`main@f76e02b`, `feature/tesana-milestone-001@3725fc6`) | **MIT License** (verified in `LICENSE` file on GitHub `main`) | `Copyright (c) 2025 Bart` | Extracted simulation files reside in `packages/simulation-core/` with `"private": true` and `"license": "MIT"`. **Preservation Requirement**: Retain original `Copyright (c) 2025 Bart` MIT license notice and obtain explicit Newport River Company / author distribution sign-off before publishing `@newportriver/simulation-core` externally (e.g., npm registry or public release). |
| **`NewportRiver/Tradecraft`** (`main@615ffa4`) | `README.md` states **MIT License**, but **NO `LICENSE` file exists** on `main` (verified HTTP 404). | Not formally specified in a root `LICENSE` file. | **Action Required Before Distribution**: Add a formal root `LICENSE` file to `NewportRiver/Tradecraft` (confirming Newport River Company / author copyright and license terms) before any external distribution or release build. |
| **`@newportriver/simulation-core`** (`packages/simulation-core/`) | Declared `"private": true`, `"license": "MIT"` (internal workspace package only). | Derived from Dimensius (`3725fc6`) + Newport River M1 adapters. | Internal monorepo/workspace use only until formal licensing authorization & `LICENSE` files are placed in both repositories and package root. |

---

## 2. Direct Third-Party Dependencies (Resolved from `package.json` & `node_modules`)

`@newportriver/simulation-core` itself has **zero (`0`) runtime dependencies** and **zero (`0`) devDependencies**.

All third-party dependencies below belong to the root TerraTrade (`tradecraft`) application workspace:

| Scope | Package | Declared Range | Installed Version | SPDX License |
| :--- | :--- | :--- | :--- | :--- |
| Runtime | `@google/genai` *(unused in M1)* | `^1.29.0` | `1.46.0` | `Apache-2.0` |
| Runtime | `@tailwindcss/vite` | `^4.1.14` | `4.2.2` | `MIT` |
| Runtime | `@types/three` | `^0.183.1` | `0.183.1` | `MIT` |
| Runtime | `@vitejs/plugin-react` | `^5.0.4` | `5.2.0` | `MIT` |
| Runtime | `cannon-es` *(preserved in M1)* | `^0.20.0` | `0.20.0` | `MIT` |
| Runtime | `clsx` | `^2.1.1` | `2.1.1` | `MIT` |
| Runtime | `dotenv` | `^17.2.3` | `17.3.1` | `BSD-2-Clause` |
| Runtime | `express` | `^4.21.2` | `4.22.1` | `MIT` |
| Runtime | `firebase` | `^12.11.0` | `12.11.0` | `Apache-2.0` |
| Runtime | `framer-motion` | `^12.38.0` | `12.38.0` | `MIT` |
| Runtime | `lucide-react` | `^0.546.0` | `0.546.0` | `ISC` |
| Runtime | `motion` *(duplicate/unused)* | `^12.23.24` | `12.38.0` | `MIT` |
| Runtime | `react` | `^19.0.0` | `19.2.4` | `MIT` |
| Runtime | `react-dom` | `^19.0.0` | `19.2.4` | `MIT` |
| Runtime | `socket.io` | `^4.8.3` | `4.8.3` | `MIT` |
| Runtime | `socket.io-client` | `^4.8.3` | `4.8.3` | `MIT` |
| Runtime | `tailwind-merge` | `^3.5.0` | `3.5.0` | `MIT` |
| Runtime | `three` | `^0.183.2` | `0.183.2` | `MIT` |
| Runtime | `vite` | `^6.2.0` | `6.4.1` | `MIT` |
| Dev | `@types/express` | `^4.17.21` | `4.17.25` | `MIT` |
| Dev | `@types/node` | `^22.14.0` | `22.19.15` | `MIT` |
| Dev | `autoprefixer` | `^10.4.21` | `10.4.27` | `MIT` |
| Dev | `esbuild` | `^0.27.4` | `0.27.4` | `MIT` |
| Dev | `tailwindcss` | `^4.1.14` | `4.2.2` | `MIT` |
| Dev | `tsx` | `^4.21.0` | `4.21.0` | `MIT` |
| Dev | `typescript` | `~5.8.2` | `5.8.3` | `Apache-2.0` |
| Dev | `vitest` *(added in M1)* | `^5.1.2` | `5.1.2` | `MIT` |

All 27 direct dependencies use permissive open-source licenses (`MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause`) with zero GPL/AGPL/copyleft obligations. Complete transitive dependency resolution is pinned in `package-lock.json`.
