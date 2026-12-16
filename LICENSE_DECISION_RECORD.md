# License Decision Record (M1.1-D)

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Milestone:** M1.1 — Security and Infrastructure Stabilization  
**Status:** Pending Executive Authorization for Root Project License

---

## 1. Directive Compliance & Current Repository License State

Per the M1.1 Implementation Directive:

- **No root `LICENSE` file has been created or published in M1.1.** Selecting or publishing a root repository license requires explicit written authorization from Newport River Company.
- **Upstream MIT attribution is explicitly preserved.** `packages/simulation-core/LICENSE` contains the verbatim Dimensius MIT license (`Copyright (c) 2025 Bart`), and `THIRD_PARTY_NOTICES.md` documents all upstream and direct npm dependency licenses.
- **`package.json` remains marked `"private": true`** with no `"license"` field added to avoid falsely declaring an unauthorized root license.

---

## 2. Licensing Compatibility Assessment

| Codebase Segment | Provenance | Current License Status | Obligations |
| :--- | :--- | :--- | :--- |
| `packages/simulation-core/` | Derived from Dimensius (`Copyright (c) 2025 Bart`) | **MIT License** (`packages/simulation-core/LICENSE`) | Retain copyright notice and MIT permission notice in all copies or substantial portions. Compatible with both proprietary and open-source root licenses. |
| Root application (`src/`, `server.ts`, `scripts/`, `tests/`, docs) | Newport River Company | **Unlicensed / All Rights Reserved (Default)** pending formal decision | Must not publish or imply an open-source license without Newport River Company sign-off. |
| Direct npm dependencies (`package-lock.json`) | Open-source registries | **Permissive only:** MIT, Apache-2.0, ISC, BSD-2-Clause | Retain license/notice files in distributions (tracked in `THIRD_PARTY_NOTICES.md`). Zero GPL/AGPL/LGPL copyleft dependencies introduced. |
| `SURVIVAL-R001` research refs | Research-only analysis | **No code/assets imported** | Maintain clean-room boundary; never import unlicensed assets from `3D-Survival-Game-Unity`. |

---

## 3. Options Awaiting Newport River Company Executive Decision

1. **Option A — Proprietary Root + Preserved MIT Simulation Core Notice:** Keep the root repository proprietary (`"private": true`, commercial/all-rights-reserved root `LICENSE`), while continuing to preserve `packages/simulation-core/LICENSE` (`Copyright (c) 2025 Bart`, MIT) and `THIRD_PARTY_NOTICES.md`.
2. **Option B — Permissive Open-Source Root (e.g., Apache-2.0 or MIT):** Adopt a formal OSI-approved root `LICENSE` for Newport River Company contributions while keeping `packages/simulation-core/LICENSE` and `THIRD_PARTY_NOTICES.md`.
3. **Option C — Dual / Source-Available Policy:** Defer public licensing until M2/M3 architecture matures, retaining current `"private": true` internal repository posture.

---

## 4. Required Next Action

No further licensing changes will be made until Newport River Company issues a signed license selection for the root repository.
