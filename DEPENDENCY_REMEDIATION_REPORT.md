# Dependency Remediation Report (M1.1-A)

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Baseline Commit:** `635ca566f6ab63d7a5b787f183066eee30a3e1b9` (`integration/m1-simulation-extraction`)  
**Policy Enforced:** No `npm audit fix --force`; no `package.json` `overrides`; controlled non-breaking increments only; full regression verification after remediation.

---

## 1. Executive Summary

- **Unused Dependencies Removed:** `@google/genai` (`^1.29.0`) and `motion` (`^12.23.24`) were verified to have **zero** static imports, dynamic imports, build config references, runtime usage, test usage, or transitive parent consumers, and were cleanly removed.
- **Advisory Count Reduced:** **`23` → `5`** (`-78.3%`), eliminating **100% of critical advisories (`3 → 0`)**, **100% of moderate advisories (`7 → 0`)**, and **100% of active runtime high-severity Express / Socket.io / WebSocket / Vite / protobufjs advisories**.
- **Remaining Advisories (`5` npm audit nodes = `2` root upstream causes):** Both require **semver-major breaking upgrades** (`firebase@13.5.1` and `esbuild@0.28.2`). Neither affects reachable M1.1 production runtime paths.

| Severity | M1 Certified Baseline | M1.1 Post-Remediation | Delta |
| :--- | :---: | :---: | :---: |
| Critical | 3 | **0** | -3 (-100%) |
| High | 11 | **4** *(1 root cause: `@grpc/grpc-js`)* | -7 (-63.6%) |
| Moderate | 7 | **0** | -7 (-100%) |
| Low | 2 | **1** *(dev-only Windows `esbuild.serve`)* | -1 (-50%) |
| **Total** | **23** | **5** | **-18 (-78.3%)** |

---

## 2. Unused Dependency Verification Evidence (Pre-Removal)

Before editing `package.json`, full workspace searches were performed across all source, config, script, and test files (excluding `node_modules/`, `dist/`, `.git/`), plus `package-lock.json` dependency graph inspection:

| Package | Static / Dynamic Imports | Build Config (`vite.config.ts`, `scripts/build-server.mjs`) | Runtime / Test Usage | Transitive Parents in `package-lock.json` | Disposition |
| :--- | :---: | :---: | :---: | :---: | :--- |
| `@google/genai` | 0 matches | 0 matches | 0 matches | `["<root>"]` only | **Removed** |
| `motion` | 0 matches (`src/App.tsx` imports `framer-motion`, not `motion`) | 0 matches | 0 matches | `["<root>"]` only | **Removed** |

---

## 3. Controlled Remediation Increments

1. **Increment 1:** Removed `@google/genai` and `motion` from `package.json`, refreshed lockfile via `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, and verified clean install via `npm ci --ignore-scripts`.
2. **Increment 2:** Executed non-force `npm audit fix --ignore-scripts` and clean install `npm ci --ignore-scripts`, resolving 20 vulnerable package entries across critical, high, moderate, and low advisories.
3. **Increment 3:** Updated direct `express` within its existing semver `^4.21.2` range (`4.22.1 → 4.22.3`) via `npm update express --package-lock-only --ignore-scripts && npm ci --ignore-scripts`, pulling `qs` from `6.14.4 → 6.16.3` and eliminating the final 4 moderate `qs` advisories (`GHSA-q8mj-m7cp-5q26`, `GHSA-x5fp-wj9c-mxmx`, `GHSA-4mjr-xmp4-gh2g`, `GHSA-6pq8-jhm2-2vcw`).

---

## 4. Remediated Package Log

| Package | Previous Version | New Version | Advisory Identifier(s) | Max Severity | Exposure | Compatibility / Regression |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| `protobufjs` | `7.5.4` | `7.6.6` | `GHSA-xq3m-2v4x-88gg`, `GHSA-66ff-xgx4-vchm`, `GHSA-75px-5xx7-5xc7`, `GHSA-jvwf-75h9-cwgg`, `GHSA-685m-2w69-288q`, `GHSA-wcpc-wj8m-hjx6`, +8 mod/low | Critical | Transitive (`firebase`) | Non-breaking patch/minor; all tests pass |
| `proxy-addr` | `2.0.7` | `2.0.8` | `GHSA-jqcg-44mw-7w3h` | Critical | Runtime (`express`) | Non-breaking patch; all tests pass |
| `websocket-driver` | `0.7.4` | `0.8.3` | `GHSA-xv26-6w52-cph6`, `GHSA-v36f-rjg3-3v46`, `GHSA-c4gv-fww2-jp3r`, `GHSA-9g4r-f5gq-qjrr`, `GHSA-7487-9gcw-9w8w`, `GHSA-v674-7268-hvqh`, `GHSA-j7r2-xppq-m353`, `GHSA-mxfr-rg9v-vp3c`, `GHSA-pgmr-8h6h-x8vv`, `GHSA-mp7j-qc5w-4988` | Critical | Transitive (`firebase` / WS) | Non-breaking minor; all tests pass |
| `body-parser` | `1.20.4` | `1.20.9` | `GHSA-27r3-jxmh-p828`, `GHSA-v422-hmwv-36x6` | High | Runtime (`express`) | Non-breaking patch; all tests pass |
| `engine.io` | `6.6.6` | `6.6.13` | `GHSA-r635-g3xr-vw7x`, `GHSA-gr94-w7qr-f4j3`, `GHSA-2gc4-cqfq-p2gv`, `GHSA-v775-f652-7rv6`, `GHSA-c8pq-854x-25q2` | High | Runtime (`socket.io`) | Non-breaking patch; E2E Socket.io tests pass |
| `socket.io-parser` | `4.2.6` | `4.2.7` | `GHSA-2m8v-j782-fhvr` | High | Runtime (`socket.io`) | Non-breaking patch; E2E Socket.io tests pass |
| `ws` | `8.18.3` | `8.23.3` | `GHSA-96hv-2xvq-fx4p`, `GHSA-37g9-w4hg-h9qr`, `GHSA-58qx-3vcg-4xpx` | High | Runtime (`socket.io` / `engine.io`) | Non-breaking minor; E2E Socket.io tests pass |
| `path-to-regexp` | `0.1.12` | `0.1.13` | `GHSA-37ch-88jc-xwx2` | High | Runtime (`express`) | Non-breaking patch; `/api/health` & routes pass |
| `vite` | `6.4.1` | `6.4.6` | `GHSA-p9ff-h696-f583`, `GHSA-587h-7wmj-h5pm`, `GHSA-4w7w-66w2-5vf9`, `GHSA-rq7h-c2jc-7f22`, `GHSA-fx2h-pf6j-xcff`, +4 dev/Win | High | Dev server / build | Non-breaking patch; `vite build` passes |
| `browserslist` | `4.28.1` | `4.29.6` | `GHSA-c83g-rgw3-j3cx`, `GHSA-73wf-gq98-2v4g` | High | Dev / build (`autoprefixer`) | Non-breaking minor; `vite build` passes |
| `nanoid` | `3.3.11` | `3.3.20` | `GHSA-28wg-ghj8-5hjv`, `GHSA-2v37-7h3g-55p8`, `GHSA-xwg4-73v4-xw9w` | High | Dev / build (`postcss`) | Non-breaking patch; `vite build` passes |
| `postcss` | `8.5.8` | `8.5.35` | `GHSA-6g55-p6wh-862q`, `GHSA-r28c-9q8g-f849`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-qx2v-qp2m-jg93` | High | Dev / build (`tailwindcss`) | Non-breaking patch; CSS build passes |
| `source-map-js` | `1.2.1` | `1.3.0` | `GHSA-68fv-2mgg-jv7q` | High | Dev / build (`postcss`) | Non-breaking minor; CSS build passes |
| `express` / `qs` | `4.22.1` / `6.14.4` | `4.22.3` / `6.16.3` | `GHSA-q8mj-m7cp-5q26`, `GHSA-x5fp-wj9c-mxmx`, `GHSA-4mjr-xmp4-gh2g`, `GHSA-6pq8-jhm2-2vcw` | Moderate | Runtime (`express`) | Non-breaking patch; all tests pass |
| `@protobufjs/utf8` | `1.1.0` | `1.1.2` | `GHSA-q6x5-8v7m-xcrf` | Moderate | Transitive (`protobufjs`) | Non-breaking patch; all tests pass |
| `baseline-browser-mapping` | `2.10.9` | `2.11.44` | `GHSA-w5vr-8v7q-w6rv` | Moderate | Dev / build | Non-breaking minor; build passes |
| `engine.io-client` | `6.6.4` | `6.6.9` | Transitive `ws` advisory | Moderate | Client (`socket.io-client`) | Non-breaking patch; E2E Socket.io passes |
| `socket.io-adapter` | `2.5.6` | `2.5.9` | Transitive advisory | Moderate | Runtime (`socket.io`) | Non-breaking patch; E2E Socket.io passes |
| `fflate` | `0.8.2` | `0.8.4` | `GHSA-px8p-9vwx-vf98` | Moderate | Transitive (`three` / tools) | Non-breaking patch; build passes |
| `semver` | `6.3.1` | `6.3.2` | `GHSA-rfgr-cjwv-66j6` | Moderate | Dev / build | Non-breaking patch; build passes |
| `@babel/core` | `7.29.0` | `7.29.20` | `GHSA-4x5r-pxfx-6jf8` | Low | Dev / build | Non-breaking patch; build passes |

---

## 5. Documented Remaining Advisories (Breaking Major Upgrades Only)

Zero non-breaking advisories remain. The 5 remaining `npm audit` entries correspond to **2 upstream root packages**, neither of which was forced or suppressed with `overrides`:

### 5.1 `@grpc/grpc-js@1.9.16` (4 audit nodes: `@grpc/grpc-js`, `@firebase/firestore`, `@firebase/firestore-compat`, `firebase`)
- **Advisories:** `GHSA-m9gg-hp2v-232j` (High — mTLS `getAuthContext` certificate authorization edge case in gRPC server), `GHSA-f596-whhp-79r4` (Low — gRPC server error message transmission).
- **Required Fix:** Semver-major upgrade `firebase@12.11.0 → 13.5.1` (`isSemVerMajor: true`).
- **Verified M1.1 Exposure Assessment:** **Not reachable in M1.1 runtime.**
  - The browser bundle uses Firebase Auth / Firestore WebChannel over HTTPS (`@grpc/grpc-js` is a Node-only gRPC transport never bundled into browser builds).
  - The Node.js server (`server.ts` / `src/server/app.ts`) verifies Firebase ID tokens directly against Google's HTTPS JWKS endpoint using Node's native `node:crypto` module and does **not** import `firebase`, `@firebase/firestore`, or `@grpc/grpc-js` at all.
  - Neither advisory affects client-side Firebase Auth.
- **Planned Disposition:** Schedule controlled evaluation of `firebase@13.x` during M2 persistence architecture planning.

### 5.2 `esbuild@0.27.7` (1 audit node: direct devDependency)
- **Advisory:** `GHSA-g7r4-m6w7-qqqr` (Low — arbitrary file read when running `esbuild`'s built-in development server on Windows).
- **Required Fix:** Semver-major upgrade `esbuild@0.27.7 → 0.28.2` (`isSemVerMajor: true`).
- **Verified M1.1 Exposure Assessment:** **Not reachable in production, Linux, or Android/Termux.**
  - `esbuild` is strictly a `devDependency` invoked solely by `scripts/build-server.mjs` via `esbuild.build(...)` during offline build packaging; `esbuild.serve()` is never invoked anywhere in the repository.
  - Kept at `0.27.x` in M1.1 to preserve exact native Android ARM64 Termux build compatibility verified in M1-F-R2.
- **Planned Disposition:** Re-evaluate `esbuild@0.28.x` alongside Android ARM64 Termux validation in M2.

---

## 6. Android ARM64 Compatibility Impact

- `scripts/build-server.mjs` remains unchanged and builds `dist/server.cjs` cleanly with `esbuild@0.27.7` and externalized `vite`.
- Zero native C/C++ `node-gyp` build dependencies were introduced.
- Full verification on physical Android/Termux ARM64 is scheduled for Hermes M1.1 independent verification.
