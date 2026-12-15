# M1-F Dependency Security Audit Report (All 23 npm Advisories)

**Audit Date (UTC):** 2026-12-15  
**Environment:** Node `v22.24.0`, npm `10.9.9` (`npm audit --json`)  
**Summary:** **23 total advisories** — `3 critical`, `12 high`, `6 moderate`, `2 low` (all pre-existing in TerraTrade's dependency tree; `@newportriver/simulation-core` has **0 dependencies** and **0 advisories**).  
**Policy Note:** Per M1-F source preservation rules, `package.json` and `package-lock.json` were NOT mutated during this checkpoint. Remediation commands below are ready for Hermes / M2 dependency maintenance once the M1 Git checkpoint is verified.

---

## Complete Breakdown of All 23 Advisories

| # | Severity | Package | Direct? | Dependency Chain (Parent) | Runtime Exposure Assessment | Available Remediation |
| :---: | :--- | :--- | :---: | :--- | :--- | :--- |
| 1 | **CRITICAL** | `protobufjs` (`<=7.6.5`) | No | `@google/genai`, `@grpc/proto-loader` (`firebase`) | **Low in M1**: `@google/genai` is unused; browser Firestore uses WebChannel rather than Node gRPC. Becomes relevant if Node gRPC/unused SDK is invoked. | Remove unused `@google/genai` + run `npm audit fix` / update `firebase`. |
| 2 | **CRITICAL** | `proxy-addr` (`1.1.0 - 2.0.7`) | No | `express` (`4.22.1`) | **Conditional Server Exposure**: IP spoofing via IPv4-mapped IPv6 trust subnet applies when `app.set('trust proxy', ...)` is enabled (not currently set in `server.ts`, but relevant behind Cloud Run/reverse proxies). | Run `npm audit fix` (updates `proxy-addr` within Express 4). |
| 3 | **CRITICAL** | `websocket-driver` (`<=0.8.2`) | No | `faye-websocket` (transitive via `firebase` RTDB Node fallback) | **None in M1**: Realtime Database is unused; `server.ts` uses `socket.io`/`ws`, not `faye-websocket`. | Run `npm audit fix` / update `firebase`. |
| 4 | **HIGH** | `@grpc/grpc-js` (`<=1.13.5`) | No | `@firebase/firestore` | **None in M1**: `server.ts` does not run the Firebase client SDK over Node gRPC; browsers use WebChannel. | Run `npm audit fix` / update `firebase`. |
| 5 | **HIGH** | `body-parser` (`<=1.20.8`) | No | `express` | **Low in M1 / Active once REST added**: `server.ts` currently serves Vite/static files and Socket.io without mounting `express.json()`. | Run `npm audit fix`. |
| 6 | **HIGH** | `browserslist` (`<=4.28.6`) | No | `@vitejs/plugin-react`, `autoprefixer` | **Build/Dev Only**: Not included in client bundle or production server runtime. | Run `npm audit fix`. |
| 7 | **HIGH** | `engine.io` (`<=6.6.12`) | No | `socket.io` (`4.8.3`) | **ACTIVE Server Runtime Exposure**: Used directly by `server.ts` Socket.io server (polling/WebTransport/memory exhaustion DoS advisories). **Priority remediation before public deployment.** | Run `npm audit fix` / update `socket.io` & `engine.io`. |
| 8 | **HIGH** | `nanoid` (`<=3.3.17`) | No | `postcss` | **Build/Dev Only**: Used by PostCSS during CSS build, not in runtime simulation or server. | Run `npm audit fix`. |
| 9 | **HIGH** | `path-to-regexp` (`<0.1.13`) | No | `express` | **Low Active Server Exposure**: Used by Express router in `server.ts`, which currently defines only a static `app.get("*")` catch-all (no multi-parameter regex routes yet). | Run `npm audit fix`. |
| 10 | **HIGH** | `picomatch` (`4.0.0 - 4.0.3`) | No | `vite`, `tinyglobby` | **Build/Dev Only**: File globbing during dev/build; zero production runtime exposure. | Run `npm audit fix`. |
| 11 | **HIGH** | `postcss` (`<=8.5.22`) | No | `vite` | **Build/Dev Only**: CSS transform pipeline at build time; zero production runtime exposure. | Run `npm audit fix`. |
| 12 | **HIGH** | `socket.io-parser` (`4.0.0 - 4.2.6`) | No | `socket.io`, `socket.io-client` | **ACTIVE Server & Client Runtime Exposure**: Zero-attachment memory exhaustion advisory affects live Socket.io framing in `server.ts` and browser clients. **Priority remediation before public deployment.** | Run `npm audit fix` / update `socket.io` & `socket.io-client`. |
| 13 | **HIGH** | `source-map-js` (`1.0.0 - 1.2.1`) | No | `@tailwindcss/node`, `postcss` | **Build/Dev Only**: CSS source-map processing during build; zero production runtime exposure. | Run `npm audit fix`. |
| 14 | **HIGH** | `vite` (`<=6.4.3`) | **Yes** | `<root>` (`package.json`) | **Dev Server Only**: Active when `NODE_ENV !== 'production'` (`vite.middlewares` in `server.ts`); production mode (`NODE_ENV=production`) serves static `dist/` without Vite dev server. | Upgrade `vite` (`npm audit fix` / bump to patched `6.x` or `7.x`). |
| 15 | **HIGH** | `ws` (`8.0.0 - 8.22.2`) | No | `engine.io`, `engine.io-client`, `socket.io-adapter`, `@google/genai` | **ACTIVE Server Runtime Exposure**: Underlying WebSocket transport for `socket.io` in `server.ts` (uninitialized memory disclosure & DoS advisories). **Priority remediation before public deployment.** | Run `npm audit fix` (upgrades `ws` across Socket.io stack). |
| 16 | **MODERATE** | `@protobufjs/utf8` (`<=1.1.0`) | No | `protobufjs` | **Low in M1**: Same exposure profile as #1 (`protobufjs`). | Run `npm audit fix`. |
| 17 | **MODERATE** | `baseline-browser-mapping` (`>=2.0.0 <2.11.0`) | No | `browserslist` | **Build/Dev Only**: Zero runtime exposure. | Run `npm audit fix`. |
| 18 | **MODERATE** | `engine.io-client` (`6.0.0 - 6.6.4`) | No | `socket.io-client` | **Low Client / Node Exposure**: Transitive advisory via `ws` (browsers use native WebSocket API; Node Socket.io clients affected). | Run `npm audit fix`. |
| 19 | **MODERATE** | `fflate` (`0.8.0 - 0.8.2`) | No | `@types/three` | **None in M1**: Only referenced via `@types/three` / unused Three.js archive loaders; never invoked in M1. | Run `npm audit fix`. |
| 20 | **MODERATE** | `qs` (`2.2.5 - 6.16.0`) | No | `express`, `body-parser` | **ACTIVE Server Runtime Exposure**: Express default query string parser in `server.ts` (DoS via crafted query parameters). | Run `npm audit fix`. |
| 21 | **MODERATE** | `socket.io-adapter` (`2.5.2 - 2.5.6`) | No | `socket.io` | **ACTIVE Server Runtime Exposure**: Inherits `ws` advisory (#15) on `server.ts`. | Run `npm audit fix`. |
| 22 | **LOW** | `@babel/core` (`<=7.29.0`) | No | `@vitejs/plugin-react` | **Build/Dev Only**: Zero production runtime exposure. | Run `npm audit fix`. |
| 23 | **LOW** | `esbuild` (`0.27.3 - 0.28.0`) | **Yes** (dev) | `<root>`, `tsx`, `vite` | **Dev Server Only (Windows)**: Arbitrary file read on Windows dev server; Linux production container unaffected. | SemVer major upgrade (`esbuild@0.28.2+`, `npm audit fix --force` or coordinated devDependency bump). |

---

## Priority Remediation Order (Post-M1 Checkpoint)
1. **Immediate Runtime Server Priority** (before any public multiplayer test): Patch `socket.io` (`engine.io`, `socket.io-parser`, `socket.io-adapter`, `ws`) and `express` (`proxy-addr`, `qs`, `path-to-regexp`, `body-parser`) via `npm audit fix` and lockfile regeneration.
2. **Cleanup Unused Dependencies**: Remove unused `@google/genai` and duplicate `motion` from `package.json` (eliminates unneeded `protobufjs` / `ws` paths).
3. **Dev/Build Tooling**: Bump `vite` and `esbuild` in a dedicated M2 dependency PR and re-verify `npm test && npm run typecheck:sim && npm run lint && npm run build`.
