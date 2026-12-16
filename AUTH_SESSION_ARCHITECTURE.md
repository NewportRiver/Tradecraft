# Authentication, Session Lifecycle, Economy & Server Configuration Architecture (M1.1-B)

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Milestone:** M1.1 — Security and Infrastructure Stabilization

---

## 1. Architectural Overview

M1.1-B replaces the prototype M1 session handler and client-side Firestore currency initializer with a deterministic, server-authoritative session lifecycle and strict runtime server configuration:

- **`src/server/security.ts`:** Cryptographic RS256 Firebase ID token verification, `parseServerPort()`, `validateTestAuthConfig()`, and `SessionSecurityGuard` (single-active-session enforcement, duplicate-session eviction, concurrent disconnect race protection, token expiration/reauthentication, per-socket event rate limiting, movement validation, idempotent trade rejection, and unauthorized mutation denial).
- **`src/server/app.ts`:** Reusable Express + Socket.io server factory (`createTerraTradeServer()`) used by both CLI startup (`server.ts` → `dist/server.cjs`) and real in-process E2E integration tests (`tests/e2e-auth-socket.test.ts`).
- **`server.ts`:** Minimal CLI entry point parsing `PORT`, enforcing fail-fast startup validation, handling `EADDRINUSE` cleanly, and performing graceful `SIGINT`/`SIGTERM` shutdown.
- **`src/App.tsx`:** Removed all client-side Firestore `setDoc`/`updateDoc` calls (`currency: 1000`, `inventory`, `vitals`) and replaced the Balance card with a clearly labeled **Read-Only Economy Reference** sourced from `@newportriver/simulation-core`.

---

## 2. Cryptographic Authentication & Production Safety Boundary

1. **Handshake Verification (`io.use`):** Every Socket.io connection MUST supply a valid RS256 Firebase ID token in `socket.handshake.auth.token`.
   - Verified claims: `alg === "RS256"`, non-empty `kid`, `aud === projectId`, `iss === "https://securetoken.google.com/" + projectId`, valid `sub` (`1..128` chars), `exp > nowSec`, `iat <= nowSec + 300`, and cryptographic RSA-SHA256 signature verification against Google's JWKS keys.
   - Permanent character identity `charId` is deterministically derived from verified `uid` (`chr_<sha256[0..12]>`), never from mutable `socket.id` or client-supplied IDs.
2. **Test Auth Isolation (`validateTestAuthConfig`):**
   - Integration tests inject a local test RSA public key resolver (`testAuth`) so tests exercise the **exact** RS256 JWT verification code path without skipping signature/claim checks.
   - `validateTestAuthConfig()` unconditionally **throws** if `testAuth` is supplied when `NODE_ENV === "production"`, preventing accidental auth bypass in production deployments.

---

## 3. Session Lifecycle State Machine

Each authenticated connection receives an immutable `(uid, socketId, sessionId, sessionGeneration, tokenExpSec)` tuple bound at `"connection"`:

| Lifecycle Event | Server Enforcement | Guarantees |
| :--- | :--- | :--- |
| **Authenticated Connection** | `guard.registerSessionWithEviction()` atomically increments `sessionGeneration`, generates `sess_<16 hex>`, binds `tokenExpSec = identity.expSec`, and replaces any prior active session for `uid`. | Single active session per UID enforced immediately upon connect. |
| **Duplicate-Session Eviction** | If an older socket existed for the same `uid`, the server emits `sessionEvicted` (`code: "session_evicted"`) to the older socket and disconnects it after flushing the eviction frame. | Older clients are explicitly notified and evicted; no parallel dual sessions allowed. |
| **Stale-Session Rejection** | Every post-connect event (`join`, `move`, `trade`, `worldModify`, `inventoryModify`, `balanceModify`) validates `assertActiveSession(uid, socket.id, sessionId, nowMs)`. | Any frame arriving from an evicted socket before TCP teardown is rejected immediately with `code: "stale_session"`. |
| **Concurrent Disconnect Race Protection** | `guard.disconnectSocket(uid, socketId, sessionId)` requires **both** `socketId` AND `sessionId` to match the currently active record before deleting `playersByUid` or emitting `playerLeft`. | A delayed `disconnect` event from an evicted older socket can **never** tear down or corrupt a newer authorized session. |
| **Runtime Token Expiration** | `assertActiveSession` checks `Math.floor(nowMs / 1000) < rec.tokenExpSec` on every event. When expired, emits `authExpired` and rejects the action with `code: "token_expired"`. | Expired sessions cannot continue performing actions indefinitely on long-lived WebSockets. |
| **Reauthentication (`reauthenticate`)** | Verifies fresh RS256 token, enforces `newIdentity.uid === activeUid` (`identity_mismatch` otherwise), verifies socket is still the active non-evicted session (`stale_session` otherwise), and updates `tokenExpSec`. | Seamless token refresh for active sockets; impossible for evicted sockets or mismatched identities to hijack a session. |
| **Disconnect & Reconnect** | Clean active disconnect archives last known authoritative position/rotation in `lastKnownPositionByUid`, removes `playersByUid`, and broadcasts `playerLeft`. Reconnecting restores last position with incremented `sessionGeneration` and zero currency minting. | Clean presence cleanup and state continuity without client-trust exploits. |
| **Per-Socket Rate Limiting** | Rolling 1-second window (`maxEventsPerSecond`, default `25/s`) checked via `guard.checkEventRateLimit()`. Excess events emit `rateLimited` (`code: "rate_limited"`). | Mitigates WebSocket event flooding and abuse. |

---

## 4. Authoritative Economy Alignment (No Secondary Ledgers)

- **Removed Unauthorized Client Writes:** `src/App.tsx` no longer imports `setDoc`, `updateDoc`, `getDoc`, or `db`, and no longer initializes `currency: 1000`, `inventory`, or `vitals` in Firestore.
- **Single Canonical Reference Source:** Both `src/server/app.ts` (`init.economyReference`) and `src/App.tsx` import `GENESIS_MICRO_DIM` (`100_000_000`), `MICRO_DIM_PER_DIM` (`1_000_000`), and `GENESIS_REFERENCE_USD` (`100`) directly from `packages/simulation-core/src/index.ts`.
- **Explicit Read-Only Labeling:** The HUD displays `Economy Reference (Read-Only) — 100.00 DIM (100,000,000 µDIM, ref $100.00) — Non-authoritative M1.1 reference; client balance writes disabled.`
- **Explicit Mutation Denials:** Socket handlers explicitly deny `worldModify` (`unauthorized_world_modify`), `inventoryModify` (`unauthorized_inventory_modify`), `balanceModify` (`unauthorized_balance_modify`), and unsettled/duplicate `trade` requests (`settlement_not_enabled` / `duplicate_transaction`, `settled: false`).

---

## 5. Validated `PORT` Configuration & Zero-Leak Health Endpoint

- **`parseServerPort()`:**
  - Unset or empty `PORT` → defaults to `3000`.
  - Valid base-10 integer `1..65535` → accepted (e.g., `PORT=4179`).
  - Non-numeric, negative, floating-point, out-of-range, or `0` in CLI mode → throws `InvalidPortError` and aborts startup with exit code `1`.
  - Ephemeral port `0` is allowed **only** when `allowEphemeral: true` is explicitly passed by isolated tests.
- **Port Conflict (`EADDRINUSE`):** `server.start()` catches `httpServer` `"error"` events cleanly; `server.ts` logs a concise diagnostic and exits with code `1`.
- **Controlled Shutdown:** `SIGINT` and `SIGTERM` disconnect active sockets, close Socket.io, close Vite dev middleware (if active), and close the HTTP server cleanly before exiting `0`.
- **Zero-Leak `GET /api/health`:** Disables `X-Powered-By` and returns strictly HTTP `200` with `{"ok":true,"status":"healthy"}` — zero secrets, environment variables, package versions, or stack traces.
