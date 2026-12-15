# HERMES-M1-INDEPENDENT-VERIFICATION

Status: BLOCKED — source intake and integrity passed, but the requested engineering checkpoint cannot be certified or pushed because the received package has an npm lockfile/package manifest mismatch. No M1.1 remediation or M2 work was performed.

## 1. Intake

- Original filename: `tradecraft-persistent-world-dec-15-2026-1-58-18-pm.zip`
- Source location: `/sdcard/Download/tradecraft-persistent-world-dec-15-2026-1-58-18-pm.zip`
- Equivalent Termux path: `/data/data/com.termux/files/home/storage/downloads/tradecraft-persistent-world-dec-15-2026-1-58-18-pm.zip`
- Size: `774032` bytes
- SHA-256: `96ec1538efe5e376ddd71b37c42c309c2808cff4f283e4c7d608f3c686078952`
- Intake timestamp: `2026-12-15T14:26:18-05:00`
- Original ZIP: preserved unchanged at the supplied path.
- Isolated extraction workspace: `/data/data/com.termux/files/home/.cache/hermes-terra-m1-20261215-142530/extract`
- ZIP path traversal inspection: PASS; 84 entries inspected, 0 unsafe paths.

Required project files were present, including `packages/simulation-core/`, `m1-checkpoint/`, all named M1 documents, package manifests, and `tests/`. All seven requested SURVIVAL-R001 documents were present and preserved.

## 2. Integrity

Command executed from the extracted project:

```text
sha256sum -c m1-checkpoint/SHA256SUMS.txt
```

Result: PASS, exit code 0, 64 manifest lines and 64/64 verified files. The supplied manifest was not regenerated or modified.

Independent complete-source manifest:

```text
/data/data/com.termux/files/home/.cache/hermes-terra-m1-20261215-142530/independent-SHA256SUMS.txt
```

It covers 72 extracted source/document files, including the seven survival documents and checkpoint evidence. The original ZIP checksum above is the authoritative intake checksum.

Static review found no credential-like filenames, PEM/P12/service-account files, executable files, or generated dependency directories. Secret values were not printed. Source inspection identified Firebase configuration and auth-related code; those are addressed below.

## 3. Repository baseline

GitHub access: verified as NewportRiver with repository scope through `gh auth status`.

- Tradecraft baseline object: present
- Baseline: `615ffa479dc8f9b89cbfa840c5922cfb73f9317d`
- Baseline description: `feat: Initialize TerraTrade project structure`
- Baseline worktree: clean after clone at `/data/data/com.termux/files/home/.cache/terra-trade-repo`
- Existing remote target branch `integration/m1-simulation-extraction`: not returned by `git ls-remote` during this checkpoint
- Main was not modified.

The export adds the simulation package, adapters, tests, security module, M1 documentation, checkpoint evidence, and survival research documents. No baseline files were identified as deleted by path comparison. `package.json` differs from baseline; the received lockfile is not synchronized with that manifest.

No integration branch was committed or pushed because the required reproducibility gate failed at dependency installation. Consequently there is no verified local checkpoint commit and no verified remote commit SHA. This is intentional fail-closed behavior, not a push failure.

## 4. Dimensius provenance

Dimensius repository access and source commit were verified:

- Repository: `NewportRiver/Dimensius`
- Source ref: `feature/tesana-milestone-001`
- Commit: `3725fc629f6b41be37fcee08edcfa86de587911f`

SHA-256 comparisons showed exact equality for the extracted simulation implementations of `materials.ts`, `recipes.ts`, `ledger.ts`, `world.ts`, `worldgen.ts`, `character.ts`, and `persist/serialize.ts` against the specified Dimensius commit. `persist/save.ts` differs, consistent with extraction/adaptation. Additional behavioral/structural additions are the economy module, browser storage, coordinate/spatial adapters, package entrypoint, and tests.

The supplied licensing document identifies Dimensius as MIT and notes that Tradecraft has no root LICENSE file despite README language. This remains a distribution blocker requiring owner/legal confirmation; no licensing changes were made.

## 5. Reproduction results

Host observations:

- OS/kernel: Android 14 userspace, Linux `6.1.162-android14-11`
- Architecture: `aarch64`, ABI `arm64-v8a`
- Node: `v26.2.0`
- npm: `11.16.0`
- RAM: 5.3 GiB total, 1.3 GiB available at intake snapshot
- Swap: 8.0 GiB total, 5.2 GiB free
- Storage: 6.5 GiB available on the 105 GiB data filesystem

The supplied report's Node v22.24.0/npm 10.9.9 environment was not available on this host.

Package scripts were inspected before execution. There are no package install scripts in the root manifest requiring credentials. `npm ci --ignore-scripts` was used to prevent lifecycle scripts while testing installation.

| Command | Result |
|---|---|
| `npm ci --ignore-scripts` | BLOCKED, exit 1 |
| `npm run typecheck:sim` | BLOCKED, exit 127 (`tsc` unavailable because install did not occur) |
| `npx tsc -p packages/simulation-core/tsconfig.browser.json` | BLOCKED, exit 1; no installed TypeScript |
| `npm run lint` | BLOCKED, exit 127 (`tsc` unavailable) |
| `npm test` | BLOCKED, exit 127 (`vitest` unavailable) |
| `npm run build` | BLOCKED, exit 127 (`vite` unavailable) |

The first blocker is deterministic and attributable to the received source export, not merely Android resources:

```text
npm ci can only install packages when package.json and package-lock.json are in sync
Missing: vitest@5.1.2 and its dependency chain
Invalid lock entries include picomatch, tinyglobby, and @jridgewell/sourcemap-codec
```

The manifests were not modified, and `npm install` was not used because it would rewrite the supplied lockfile and violate the preservation requirement.

## 6. Independent simulation verification

Not runtime-verified in this checkpoint because installation was blocked. The following are source/report claims only and must not be represented as independent execution results:

- Dimensius T0/T1–T7/T9–T17 acceptance suite and 10,000-action stress test
- zero material/financial discrepancies
- deterministic world-generation equivalence
- historical v1 save fixture compatibility
- atomic rollback and replay protection
- coordinate adapters and spatial occupancy validation
- reference fingerprints `4245db87:13` and `46a2920d`
- protected genesis balance `100,000,000` micro-DIM

The supplied checkpoint report records those claims, but this run did not execute them. Browser or physical Android verification was not claimed.

## 7. Security and licensing review

Static source review found implementations/tests for Firebase RS256 token verification, Socket.io auth middleware, deterministic permanent character IDs, movement bounds/rate limiting/anti-teleport checks, trade replay protection, and rejection of client-authoritative world mutation/settlement. These remain source-level findings because the security test suite could not execute.

A material security concern remains visible in `src/App.tsx`: client-side user initialization includes `currency: 1000`. Firestore rules and server code should be reviewed together before production use to ensure this cannot become an authoritative balance initialization or write path. The source itself displays M1 settlement as disabled.

The export's supplied `npm audit` report and this host's independent `npm audit --json` both report 23 vulnerabilities in the resolved dependency graph: 2 low, 6 moderate, 12 high, and 3 critical. Independent audit exited 1. Findings include transitive `@grpc/grpc-js`, `body-parser`, `browserslist`, `engine.io`/Socket.IO, protobuf-related packages, and others. Runtime exposure varies: server-facing Express/Socket.IO issues are higher priority than build-only tooling issues. No `npm audit fix --force`, dependency remediation, Firebase deployment, or infrastructure change was performed.

Licensing evidence reports permissive direct dependency licenses (MIT, Apache-2.0, ISC, BSD-2-Clause), Dimensius MIT provenance, and a missing formal Tradecraft root LICENSE. Full transitive license verification was not independently rerun because installation was blocked.

## 8. Survival research preservation

Present and preserved:

- `SURVIVAL_GAME_DESIGN.md`
- `SURVIVAL_REFERENCE_AUDIT.md`
- `SURVIVAL_COMPONENT_REUSE_MATRIX.md`
- `CHARACTER_SURVIVAL_SCHEMA.md`
- `SURVIVAL_INTEGRATION_PLAN.md`
- `SURVIVAL_TEST_PLAN.md`
- `THIRD_PARTY_LICENSE_REGISTER.md`

Static path review found no survival-specific third-party model, texture, audio, or source directory in the M1 implementation. This is a structural finding, not a license clearance or runtime proof.

## 9. Proposed M1.1 stabilization plan — not executed

1. Obtain a corrected export whose `package.json` and `package-lock.json` are synchronized; preserve both originals and record replacement provenance.
2. Re-run `npm ci` in Node v22.24.0/npm 10.9.9 or a documented compatible environment, then execute every requested typecheck, lint, test, build, audit, and independent simulation command.
3. Resolve or explicitly accept the 23 dependency advisories by package chain, runtime exposure, severity, and compatibility impact; do not use force upgrades without authorization.
4. Remove or harden client-side currency initialization and prove authoritative balance ownership through tests and rules review.
5. Add/confirm a formal Tradecraft LICENSE and preserve Dimensius attribution before publication.
6. Add reproducible fixtures/manifests for the historical v1 save bundle and fingerprint checks.
7. Only after all gates pass, create the isolated integration branch from the exact baseline, commit source plus evidence, push without force, and verify remote SHA/content.

## 10. Final disposition

M1 independent verification: NOT CERTIFIED.

Integrity and provenance intake: PASS.
Engineering reproduction: BLOCKED at `npm ci` due manifest/lock mismatch.
Git checkpoint/push: NOT PERFORMED; no verified remote commit SHA exists.
M1.1 remediation: NOT PERFORMED.
M2 development: NOT STARTED.
