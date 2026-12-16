# Android Compatibility — M1-F-R2 & M1.1 Update

## M1-F-R2 Verified Smoke-Test Evidence (Preserved)

On Android/Termux ARM64, the corrected server bundle started successfully from `dist/server.cjs` without production credentials. The server emitted its startup message and returned HTTP 200 for the root and `/api/health` probes. The process was shut down in a controlled manner after the bounded smoke test.

During M1-F-R2, the smoke test launched with `PORT=4179`, but the M1 server implementation ignored that environment variable and listened on hardcoded port `3000`:

`Server running on http://localhost:3000 (M1 auth-hardened, ephemeral session map)`

Supporting `PORT` as an explicit runtime configuration was deferred to a separately authorized configuration-improvement milestone.

---

## M1.1 Configuration & Compatibility Resolution

In M1.1-B, explicit validated `PORT` support has been implemented while strictly preserving cross-platform Android/Termux build compatibility:

1. **Programmatic Server Build Preserved:** `scripts/build-server.mjs` (`esbuild` programmatic build targeting `dist/server.cjs` with `vite` externalized) remains **unchanged**, and `esbuild` remains at `0.27.7` (`0.27.x` line verified on ARM64 Termux). Zero native C/C++ `node-gyp` dependencies were added.
2. **Validated `PORT` Environment Variable Support:**
   - Default port remains `3000` when `PORT` is unset or empty.
   - Valid alternate ports (`1..65535`, including `PORT=4179`) bind cleanly and emit:
     `Server running on http://localhost:4179 (M1.1 auth-hardened, validated PORT, ephemeral session map)`
   - Invalid `PORT` values (non-numeric, negative, floating-point, `0`, `>65535`) fail fast with exit code `1`.
   - Port conflicts (`EADDRINUSE`) log a concise error and exit cleanly with exit code `1`.
   - `SIGINT` and `SIGTERM` trigger graceful Socket.io + HTTP server shutdown with exit code `0`.
3. **Zero-Leak Health Endpoint:** `GET /api/health` returns HTTP `200` with `{"ok":true,"status":"healthy"}` and `X-Powered-By` disabled.
4. **M1.1 Verification Status:**
   - **Verified in M1.1 Linux container:** `npm run build`, `node --check dist/server.cjs`, and live `NODE_ENV=production PORT=4179 node dist/server.cjs` smoke test (`GET /api/health` → HTTP `200`, `SIGTERM` → exit `0`).
   - **Pending Independent Verification on Physical Android/Termux ARM64:** Native Android/Termux ARM64 re-verification for M1.1 is pending Hermes independent execution on `integration/m1.1-security-stabilization`. Browser and physical Android gameplay acceptance remain outside headless server smoke-test evidence.
