# Third-Party & Reference License Register (SURVIVAL-R001)

> **DOCUMENT STATUS: PRELIMINARY RESEARCH DRAFT (v0.1 — Mandatory Provenance & IP Hygiene Register)**  
> **Developer:** Newport River Company  
> **Policy:** Repository source-code licenses NEVER override separate licenses on bundled third-party art, 3D models, audio, shaders, or Unity Asset Store packages. Every external component or asset must be verified here before any code adaptation or asset inclusion.

---

## 1. First-Party Project Repositories (Newport River Company)

| Repository | Branch / Commit | Source License | Copyright / Holder | Clearance Status & Action Required |
| :--- | :--- | :--- | :--- | :--- |
| `https://github.com/NewportRiver/Dimensius` | `main@f76e02b`, `feature/tesana-milestone-001@3725fc6` | **MIT License** (`LICENSE` verified on `main`) | `Copyright (c) 2025 Bart` | Cleared for internal workspace extraction (`@newportriver/simulation-core`, `"private": true`). Retain `Copyright (c) 2025 Bart` MIT notice and obtain formal distribution sign-off before external publication. |
| `https://github.com/NewportRiver/Tradecraft` | `main@615ffa4` | `README.md` states **MIT**, but **no root `LICENSE` file exists** (HTTP 404). | Unspecified in root `LICENSE`. | **Action Required**: Add formal root `LICENSE` file confirming Newport River Company copyright and license terms before public release. |

---

## 2. Open-Source Reference Repositories (SURVIVAL-R001)

### 2.1 Reference A — Survive the Night (`https://github.com/webdevcody/survive-the-night-game`)
* **Verified Commit**: `main` @ `2bbd1ab35a3986ff764f77326d80235306b56c56` (`2026-04-16`)

| Component / Path Scope | Verified License | Copyright / Author | Clearance for TerraTrade / Dimensius | Conditions / Restrictions |
| :--- | :--- | :--- | :--- | :--- |
| Root repo & `packages/game-server`, `packages/game-client`, `packages/website`, `packages/biome-editor-server` | **MIT License** (`LICENSE` verified) | `Copyright (c) 2024 Web Dev Cody` | **CLEARED FOR CODE ADAPTATION** (with MIT attribution) | If any non-trivial TypeScript module is copied or directly adapted (Classes A/B), include `Copyright (c) 2024 Web Dev Cody` MIT license notice in a `THIRD_PARTY_NOTICES.md` file. |
| `packages/game-shared/package.json` | Declares **`ISC`** (root repo `LICENSE` is **MIT**) | `Web Dev Cody` | **CLEARED FOR CODE ADAPTATION** (permissive; preserve MIT/ISC notice) | Retain copyright and permission notice for any adapted utility files (`spatial-grid.ts`, `buffer-serialization.ts`, `professions.ts`). |
| `packages/website/public/sheets/*`, `tile-sheet.png` | **Third-Party itch.io Asset License** (`CREDITS.md` cites `https://ittaimanero.itch.io/zombie-apocalypse-tileset`) | `Ittai Manero` | **PROHIBITED — DO NOT COPY** | Separate license from repo MIT code; do not copy any sprites, tilesheets, or audio from Reference A. |
| `uwebsockets.js` (dependency of `game-server`) | Apache-2.0 (`uNetworking/uWebSockets.js`) | `uNetworking` | **NOT ADOPTED (Class E)** | Native C++ binary dependency; rejected to preserve portable Express + Socket.io stack. |

### 2.2 Reference B — 3D Survival Game Unity (`https://github.com/sevketbinali/3D-Survival-Game-Unity`)
* **Verified Commit**: `master` @ `769fb2c73af6f96bdc82dec5f34ac5f571299dc4` (`2026-06-15`)

| Component / Path Scope | Verified License | Copyright / Author | Clearance for TerraTrade / Dimensius | Conditions / Restrictions |
| :--- | :--- | :--- | :--- | :--- |
| Custom C# gameplay scripts (`Assets/Survival 3D/Scripts/**/*.cs`) | **MIT License** (`LICENSE` verified) | `Copyright (c) 2026 Şevket Binali` | **CLEARED FOR ALGORITHM REFERENCE / TS RE-IMPLEMENTATION (Class C/D)** | Do NOT import Unity/C# into TerraTrade. Independent TypeScript re-implementations of general algorithms (clamped 1P look, raycast ghost preview, 3-state wildlife FSM) are clean; retain attribution if closely porting specific logic. |
| `Assets/Survival 3D/BOXOPHOBIC/Polyverse Skies/*` & `BOXOPHOBIC/Utils/*` | **Unity Asset Store Standard EULA (Proprietary / Paid)** | `BOXOPHOBIC` | **STRICTLY PROHIBITED — DO NOT COPY** | Not covered by Ref-B MIT `LICENSE`. Zero shaders, scripts, or skyboxes may be copied. |
| `Assets/Survival 3D/Animations/Animals/*` (Stylized Wild Animals Pack) | **Unity Asset Store Standard EULA (Proprietary)** (`README.md` credits N-hance Studio asset `159154`) | `N-hance Studio` | **STRICTLY PROHIBITED — DO NOT COPY** | Not covered by Ref-B MIT `LICENSE`. Zero models, rigs, or animations may be copied. |
| `Assets/Survival 3D/Prefabs/Temp/Low Poly {Rocks,Trees,Vegetation} Pack/*` | **Commercial / Unity Asset Store EULA** (`_READ_ME/License.pdf` present; `README.md` credits `lmhpoly.com`) | `Lmhpoly` | **STRICTLY PROHIBITED — DO NOT COPY** | Not covered by Ref-B MIT `LICENSE`. Zero meshes, textures, or bonus scripts may be copied. |
| `Assets/Survival 3D/Audio/*` (Zapsplat & OpenGameArt SFX) | **Zapsplat Standard License** (no standalone redistribution) & **Mixed OpenGameArt Licenses** | Various (`Zapsplat`, `OpenGameArt`) | **STRICTLY PROHIBITED — DO NOT COPY** | Unverified per-file provenance; source fresh original or explicitly documented CC0 audio instead. |
| `Assets/Survival 3D/Icon Sprites/.../UI_Pack{1,2}`, `kenney_pirate temp`, `Survival Kit`, `Animated Characters` | **CC0 1.0 Universal (Public Domain)** (`license.txt` verified in repo) | `Kenney` (`kenney.nl`) | **DO NOT COPY FROM REF-B** *(Optional clean re-download directly from official `kenney.nl` if ever needed)* | Always download CC0 assets directly from official upstream (`kenney.nl`) with version/URL logged here—never pull third-party assets out of another game repository. |

---

## 3. Commercial Design References (Strict Clean-Room Rule)

| Title | Publisher / Rights Holder | Permitted Use in SURVIVAL-R001 | Strictly Prohibited |
| :--- | :--- | :--- | :--- |
| **Rust** | Facepunch Studios | High-level survival/building/cooperation gameplay design principles only. | Copying source code, assets, trademarks, UI iconography, or distinctive creative content. |
| **DayZ** | Bohemia Interactive | High-level physiological exposure, medical, and immersive 1P/3P design principles only. | Copying source code, assets, trademarks, or distinctive creative content. |
| **Minecraft** | Mojang / Microsoft | High-level terrain excavation/fill and material transformation principles only. | Copying source code, textures, audio, trademarks, or distinctive creative content. |
| **EVE Online** | CCP Games | High-level regional market, physical freight logistics, and civic governance principles only. | Copying source code, assets, trademarks, or distinctive creative content. |

---

## 4. Current TerraTrade / `@newportriver/simulation-core` Runtime Dependencies

* **`@newportriver/simulation-core`**: **0 third-party dependencies** (zero license overhead).
* **TerraTrade root workspace**: All 27 direct runtime & dev dependencies (`MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause` — zero copyleft/GPL) are inventoried with exact installed versions in `m1-checkpoint/LICENSING_AND_THIRD_PARTY.md`.
* **Future Candidate Additions (Not Yet Installed — Require Milestone Approval)**:
  * `phaser@3.90.0` (`MIT`) — scheduled for `M2-C` dual-perspective 2D pixel-art adapter.
  * `dependency-cruiser` (`MIT`, devDependency) — recommended for M2/M3 CI architectural boundary enforcement.
