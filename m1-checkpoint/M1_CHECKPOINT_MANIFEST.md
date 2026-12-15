# M1-F Source Preservation & Release Checkpoint Manifest

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Checkpoint:** `M1-F` (Pre-M2 Preservation Gate)  
**Date (UTC):** 2026-12-15  
**Remote Git Checkpoint Status:** **NOT YET COMMITTED OR VERIFIED** (Awaiting export from Google AI Studio UI → transfer to Hermes → independent verification → commit to `NewportRiver/Tradecraft` branch `integration/m1-simulation-extraction`).

---

## 1. Exact Google AI Studio Export Procedure (Platform Constraint)

Google AI Studio Build's coding environment does **not** expose a programmatic browser file-download tool or GitHub write/push credentials to the agent. To export this complete, preserved M1 workspace for Hermes:

1. **Option A — Download Full Project Source ZIP (Recommended for Hermes Verification):**
   * In the top-right toolbar of Google AI Studio Build, click the **Download app** icon (downward arrow / export ZIP button).
   * Save the exported `.zip` archive locally and transfer it to Hermes.
   * Note: Google AI Studio's export excludes `node_modules/` and runtime secrets automatically.
2. **Option B — Export to GitHub (Only to an Isolated Branch — NEVER `main`):**
   * In the top-right toolbar, use **Save to GitHub** and explicitly target a **new isolated branch** (`integration/m1-simulation-extraction`) or temporary staging repo for Hermes review. **Do NOT overwrite or merge into `main`.**

---

## 2. Independent Verification & Git Checkpoint Procedure on Hermes

After unzipping the exported workspace on Hermes (requires **Node.js `>=20.19`**, verified on `v22.24.0`, and **npm `10.x`**):

```bash
# 1. Verify exact SHA-256 integrity of every exported source file
sha256sum -c m1-checkpoint/SHA256SUMS.txt

# 2. Confirm zero private secrets, .env files, or node_modules were exported
ls -la .env*   # Should show ONLY .env.example (placeholder values only)

# 3. Clean deterministic install from lockfile
npm ci

# 4. Run all M1 verification boundaries (core zero-DOM, browser adapter, root typecheck, unit/equivalence tests, build)
npm run typecheck:sim
npx tsc -p packages/simulation-core/tsconfig.browser.json
npm run lint
npm test
npm run build
```

### Committing to Isolated Branch (Once Hermes Verification Passes)
```bash
git clone https://github.com/NewportRiver/Tradecraft.git tradecraft-m1-verify
cd tradecraft-m1-verify
git checkout 615ffa479dc8f9b89cbfa840c5922cfb73f9317d
git checkout -b integration/m1-simulation-extraction
# Copy verified exported files (excluding node_modules/ and dist/) into working tree
git status
git add -A
git commit -m "chore(m1): extract @newportriver/simulation-core and apply M1 baseline security hardening"
git push -u origin integration/m1-simulation-extraction
```
**Do NOT merge into `main`.** Record the resulting remote commit SHA before authorizing M2.

---

## 3. Baseline Commit Provenance & Extraction Lineage

| Repository | Branch | Exact Commit SHA | Commit Timestamp (UTC) | Role |
| :--- | :--- | :--- | :--- | :--- |
| `https://github.com/NewportRiver/Dimensius` | `main` | `f76e02b2636a99cfb525754da1927071e2cc01ae` | `2026-12-11T16:42:16Z` | Design docs, laws, `BUGLOG.md`, MIT `LICENSE` |
| `https://github.com/NewportRiver/Dimensius` | `feature/tesana-milestone-001` | `3725fc629f6b41be37fcee08edcfa86de587911f` | `2026-12-11T02:48:02Z` | **Direct extraction source** for `@newportriver/simulation-core` |
| `https://github.com/NewportRiver/Dimensius` | `release/web-playable` | `0ec33fe5cbd9e8af2e64eeb533f76e58462a5158` | `2026-12-11T02:51:42Z` | Web export & asset footprint reference |
| `https://github.com/NewportRiver/Tradecraft` | `main` | `615ffa479dc8f9b89cbfa840c5922cfb73f9317d` | `2026-03-21T20:37:29Z` | TerraTrade baseline host application |

---

## 4. Security Exclusion Audit (Verified Before Export)

* **Excluded from `SHA256SUMS.txt` and Hermes Git Commit**: `node_modules/`, `dist/`, `coverage/`, temporary `/tmp/*` files, `.env` / `.env.local` (verified absent — only placeholder `.env.example` exists), service account keys (absent), OAuth tokens (absent), and private API keys (absent).
* **Explicit Note on `firebase-applet-config.json`**: This file was pre-existing in TerraTrade prior to M1 and was left **unmodified** per M1 policy. It contains public Firebase Web SDK client configuration identifiers (`projectId`, `appId`, public Web `apiKey`, `authDomain`, `firestoreDatabaseId`) used by `src/firebase.ts` and `server.ts` (`projectId` lookup). It does **not** contain private server credentials or Firebase Admin service-account keys. If Newport River Company prefers omitting project-specific Firebase config from public Git branches, replace it with an environment-driven template during a separate approved infrastructure step.

---

## 5. Files Required to Reproduce M1 Outside Google AI Studio

All required files are enumerated with exact SHA-256 hashes in `m1-checkpoint/SHA256SUMS.txt`:
1. **Shared Simulation Package (`packages/simulation-core/`)**: `package.json`, `tsconfig.json` (zero-DOM core), `tsconfig.browser.json` (browser adapter boundary), `README.md`, `src/env.d.ts`, `src/index.ts`, `src/sim/{materials,tiles,recipes,ledger,economy,character,worldgen,world}.ts`, `src/persist/{storage,serialize,save}.ts`, `src/adapters/{coordinates,spatial,browserStorage}.ts`, `src/tests/selftest.ts`.
2. **TerraTrade Application & Server (`src/`, `server.ts`, `index.html`)**: `server.ts`, `src/server/security.ts`, `src/{App,main,firebase,types}.tsx/.ts`, `src/index.css`, `src/game/engine.ts`, `index.html`.
3. **Automated Tests (`tests/`)**: `tests/simulation-equivalence.test.ts`, `tests/coordinates-spatial.test.ts`, `tests/security-hardening.test.ts`.
4. **Build, Package & Config Manifests**: `package.json`, `package-lock.json` (authoritative npm lockfile), `bun.lock` (pre-existing), `tsconfig.json`, `vite.config.ts`, `.env.example`, `.gitignore`, `metadata.json`, `firebase-applet-config.json`, `firebase-blueprint.json`, `firestore.rules`.
5. **Engineering Documentation & Checkpoint Artifacts**: `ARCHITECTURE.md`, `WORLD_SCHEMA.md`, `INTEGRATION_PLAN.md`, `TEST_PLAN.md`, `DIMENSIUS_SOURCE_AUDIT.md`, `COMPONENT_REUSE_MATRIX.md`, `SCHEMA_RECONCILIATION.md`, `INTEGRATION_GAP_ANALYSIS.md`, `M1_REVIEW_REPORT.md`, plus pre-existing docs (`README.md`, `SURVIVAL_PLAN.md`, `UNREAL_MIGRATION.md`, `buglog.md`, `changelog.md`, `improve.md`, `schema.md`) and `m1-checkpoint/{M1_CHECKPOINT_MANIFEST.md,NPM_AUDIT_REPORT.md,LICENSING_AND_THIRD_PARTY.md,TEST_EXECUTION_LOG.txt,SHA256SUMS.txt}`.

---

## 6. M1 Review Clarifications (Explicit Verification & Honest Findings)

1. **Headless Test Scope vs. Browser Coverage**:
   * The 17 passing Dimensius acceptance tests (`T0, T1–T7, T9–T17`) ran in headless Node.js (`Vitest`) and verify simulation/conservation/save logic ONLY — they are **not** full browser or rendering coverage.
   * **`T8`** (browser portrait/landscape rotation with active UI state) and **physical Android `AT-13`** are recorded as **PENDING (`NOT VERIFIED`)**.
2. **Historical Save Compatibility Scope**:
   * Verified **only** for the specific v1 save fixtures tested in M1: (a) a live `dimensius-backup` v1 bundle generated and mutated by untouched Dimensius (`3725fc6`) and cross-imported into `@newportriver/simulation-core`, and (b) synthetic v1 save/fault/conflict/corruption fixtures in `T5`, `T11–T13`, and `tests/simulation-equivalence.test.ts`.
   * Universal historical save compatibility is **not** claimed; real historical player save fixtures must be added to the fixture corpus before claiming universal compatibility.
3. **23 npm Advisories**:
   * Fully documented by severity (`3 critical, 12 high, 6 moderate, 2 low`), parent chain, runtime exposure, and remediation in `m1-checkpoint/NPM_AUDIT_REPORT.md`.
4. **Licensing & Third-Party Dependencies**:
   * Fully documented in `m1-checkpoint/LICENSING_AND_THIRD_PARTY.md` (flagging Dimensius MIT attribution `Copyright (c) 2025 Bart`, the missing root `LICENSE` file in `NewportRiver/Tradecraft` `main`, and `@newportriver/simulation-core`'s `"private": true` internal status pending formal distribution authorization).
5. **Security Unit Tests vs. End-to-End Authenticated Integration Tests**:
   * `tests/security-hardening.test.ts` (**6/6 PASS**) consists of **security helper unit tests** (RS256 JWT verification against synthetic RSA test keys, CORS origin allowlist checks, `SessionSecurityGuard` anti-teleport & trade non-settlement checks, and static `vite.config.ts` scan).
   * **End-to-end live authenticated Socket.io handshake + live Firebase Auth / Firestore Emulator integration tests** have **NOT YET BEEN RUN** (`PENDING`) and are scheduled alongside M2/emulator verification.
6. **Separate Zero-DOM Core vs. Browser Adapter Compilation Boundaries (VERIFIED)**:
   * **Zero-DOM Core Boundary**: `packages/simulation-core/tsconfig.json` (`"lib": ["ES2022"]`, `"types": []`, explicitly excluding `src/adapters/browserStorage.ts`) compiles via `npm run typecheck:sim` with **`EXIT_CODE=0`**; exposed via `"."` in `packages/simulation-core/package.json`.
   * **Browser Storage Adapter Boundary**: `packages/simulation-core/tsconfig.browser.json` (`"lib": ["ES2022", "DOM"]`, `"types": []`, including only `src/adapters/browserStorage.ts` and `src/persist/storage.ts`) compiles independently via `npx tsc -p packages/simulation-core/tsconfig.browser.json` with **`EXIT_CODE=0`**; exposed via `"./browser-storage"` in `packages/simulation-core/package.json`.
7. **Client-Side Material & Financial Transaction Authority Audit (HONEST FINDING)**:
   * **Hardened Socket.io Server (`server.ts` / `src/server/security.ts`)**: **PASS** — no client socket event can mint currency on join, settle a trade (`settled: false, code: "settlement_not_enabled"`), or mutate authoritative world state (`code: "unauthorized_world_modify"`).
   * **Shared Core (`@newportriver/simulation-core`)**: **PASS** — `Ledger` and `MoneyLedger` enforce element/financial conservation and protected `treasury:genesis` when run authoritatively.
   * **Residual Pre-Existing Legacy Client & Firestore Gap (HONESTLY FLAGGED — REQUIRES M2/M3 RESOLUTION)**:
     * In the preserved legacy TerraTrade client (`src/App.tsx:93–108`), first-time Google sign-in still calls client-side `setDoc(doc(db, 'users', u.uid), { ..., currency: 1000, inventory: [] })`.
     * Unmodified production `firestore.rules` (intentionally frozen per M1 non-production-change policy) still permit an authenticated user to write directly to `users/{userId}` (`currency`, `inventory`) and `trades/{tradeId}`.
     * Legacy client-only Three.js gathering (`src/App.tsx:180–199`) and `/build` (`src/App.tsx:323, 381`) still mutate unpersisted local React/Three.js state in the preserved TerraTrade mode.
     * **Resolution Path**: Closing the Firestore client write paths requires approved Firestore rules hardening (emulator-tested first, then separately approved production deployment) plus server-authoritative profile/command provisioning during M2/M3.
