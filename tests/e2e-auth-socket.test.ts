// M1.1-C Real In-Process Express + Socket.io Security E2E Integration Tests
// Exercises the actual createTerraTradeServer application over real local TCP sockets
// using genuine RS256 cryptographic JWT verification (test-only RSA keypair, blocked in NODE_ENV=production).
import { afterEach, describe, expect, it } from "vitest";
import crypto from "node:crypto";
import net from "node:net";
import { io as createClient, Socket as ClientSocket } from "socket.io-client";
import { createTerraTradeServer, TerraTradeServerInstance } from "../src/server/app";
import { InvalidPortError, parseServerPort } from "../src/server/security";

const TEST_PROJECT_ID = "tradecraft-m1-1-test";
const TEST_KID = "m11-e2e-key-1";
const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const { privateKey: roguePrivateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });

function signJwt(
  payload: Record<string, unknown>,
  key: crypto.KeyObject = privateKey,
  header: Record<string, unknown> = { alg: "RS256", typ: "JWT", kid: TEST_KID }
): string {
  const h = Buffer.from(JSON.stringify(header)).toString("base64url");
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .sign("RSA-SHA256", Buffer.from(`${h}.${p}`, "ascii"), key)
    .toString("base64url");
  return `${h}.${p}.${sig}`;
}

function makeValidToken(
  uid: string,
  nowSec: number,
  opts: {
    ttlSec?: number;
    aud?: string;
    iss?: string;
    name?: string;
    key?: crypto.KeyObject;
    kid?: string;
  } = {}
): string {
  return signJwt(
    {
      aud: opts.aud ?? TEST_PROJECT_ID,
      iss: opts.iss ?? `https://securetoken.google.com/${TEST_PROJECT_ID}`,
      sub: uid,
      name: opts.name ?? `User-${uid}`,
      iat: nowSec - 10,
      exp: nowSec + (opts.ttlSec ?? 300),
    },
    opts.key ?? privateKey,
    { alg: "RS256", typ: "JWT", kid: opts.kid ?? TEST_KID }
  );
}

function waitForEvent<T = any>(socket: ClientSocket, event: string, timeoutMs = 3000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, onEvent);
      reject(new Error(`Timed out waiting for socket event '${event}' after ${timeoutMs}ms`));
    }, timeoutMs);
    const onEvent = (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    };
    socket.once(event, onEvent);
  });
}

function connectClient(
  url: string,
  token?: string,
  extraHeaders?: Record<string, string>
): Promise<{ ok: true; socket: ClientSocket } | { ok: false; error: Error; socket: ClientSocket }> {
  return new Promise((resolve) => {
    const socket = createClient(url, {
      transports: ["websocket"],
      reconnection: false,
      timeout: 3000,
      auth: token !== undefined ? { token } : {},
      extraHeaders,
    });
    socket.once("connect", () => resolve({ ok: true, socket }));
    socket.once("connect_error", (err) => resolve({ ok: false, error: err, socket }));
  });
}

describe("M1.1-C: Real Express + Socket.io Security Integration Tests", () => {
  const serversToClose: TerraTradeServerInstance[] = [];
  const socketsToClose: ClientSocket[] = [];

  async function bootTestServer(opts?: {
    port?: number;
    allowEphemeralPort?: boolean;
    maxEventsPerSecond?: number;
    nowMsProvider?: () => number;
  }) {
    let clockMs = Date.now();
    const nowMsProvider = opts?.nowMsProvider ?? (() => clockMs);
    const server = await createTerraTradeServer({
      port: opts?.port ?? 0,
      allowEphemeralPort: opts?.allowEphemeralPort ?? true,
      host: "127.0.0.1",
      enableViteDevMiddleware: false,
      serveStaticDist: false,
      maxEventsPerSecond: opts?.maxEventsPerSecond ?? 25,
      nowMsProvider,
      testAuth: {
        projectId: TEST_PROJECT_ID,
        publicKeyResolver: async (kid) => (kid === TEST_KID ? publicKey : undefined),
        nowSecProvider: () => Math.floor(nowMsProvider() / 1000),
      },
      nodeEnv: "test",
    });
    serversToClose.push(server);
    const bound = await server.start();
    return {
      server,
      port: bound.port,
      url: `http://127.0.0.1:${bound.port}`,
      getClockMs: () => clockMs,
      advanceMs: (deltaMs: number) => {
        clockMs += deltaMs;
      },
    };
  }

  afterEach(async () => {
    for (const s of socketsToClose.splice(0)) {
      try {
        s.disconnect();
      } catch {
        /* ignore */
      }
    }
    for (const srv of serversToClose.splice(0)) {
      await srv.close();
    }
  });

  it("1-4. Rejects missing, invalid/tampered, expired, wrong-audience, and wrong-issuer auth tokens on real handshake", async () => {
    const { url, getClockMs } = await bootTestServer();
    const nowSec = Math.floor(getClockMs() / 1000);

    // 1. Missing token
    const missing = await connectClient(url, undefined);
    socketsToClose.push(missing.socket);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.message).toContain("unauthorized:missing_token");

    // 2a. Malformed token
    const malformed = await connectClient(url, "not-a-valid-jwt-at-all-01234567890123456789");
    socketsToClose.push(malformed.socket);
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) expect(malformed.error.message).toContain("unauthorized:malformed_token");

    // 2b. Signed by untrusted key (invalid signature)
    const rogueTok = makeValidToken("uid_rogue", nowSec, { key: roguePrivateKey });
    const badSig = await connectClient(url, rogueTok);
    socketsToClose.push(badSig.socket);
    expect(badSig.ok).toBe(false);
    if (!badSig.ok) expect(badSig.error.message).toContain("unauthorized:invalid_signature");

    // 3. Expired token
    const expiredTok = makeValidToken("uid_exp", nowSec, { ttlSec: -5 });
    const expired = await connectClient(url, expiredTok);
    socketsToClose.push(expired.socket);
    expect(expired.ok).toBe(false);
    if (!expired.ok) expect(expired.error.message).toContain("unauthorized:token_expired");

    // 4a. Wrong audience
    const wrongAudTok = makeValidToken("uid_aud", nowSec, { aud: "wrong-project-id" });
    const wrongAud = await connectClient(url, wrongAudTok);
    socketsToClose.push(wrongAud.socket);
    expect(wrongAud.ok).toBe(false);
    if (!wrongAud.ok) expect(wrongAud.error.message).toContain("unauthorized:invalid_audience");

    // 4b. Wrong issuer
    const wrongIssTok = makeValidToken("uid_iss", nowSec, {
      iss: "https://securetoken.google.com/wrong-project-id",
    });
    const wrongIss = await connectClient(url, wrongIssTok);
    socketsToClose.push(wrongIss.socket);
    expect(wrongIss.ok).toBe(false);
    if (!wrongIss.ok) expect(wrongIss.error.message).toContain("unauthorized:invalid_issuer");
  });

  it("5. Accepts valid auth token and returns permanent charId + read-only canonical DIM reference", async () => {
    const { url, getClockMs } = await bootTestServer();
    const nowSec = Math.floor(getClockMs() / 1000);
    const tok = makeValidToken("uid_alpha", nowSec, { name: "Alice" });

    const conn = await connectClient(url, tok);
    socketsToClose.push(conn.socket);
    expect(conn.ok).toBe(true);
    if (!conn.ok) return;

    const initPromise = waitForEvent(conn.socket, "init");
    conn.socket.emit("join", { name: "Alice" });
    const init = await initPromise;

    expect(init.self.charId).toMatch(/^chr_[0-9a-f]{12}$/);
    expect(init.self.name).toBe("Alice");
    expect(init.self.currency).toBeUndefined();
    expect(init.session.sessionId).toMatch(/^sess_[0-9a-f]{16}$/);
    expect(init.session.generation).toBe(1);
    expect(init.economyReference).toEqual({
      referenceOnly: true,
      authoritativePersistence: false,
      unit: "uDIM",
      microDimPerDim: 1_000_000,
      genesisMicroDim: 100_000_000,
      genesisReferenceUsd: 100,
    });
  });

  it("6-7. Enforces single-active-session eviction, stale-session rejection, and concurrent disconnect race protection", async () => {
    const { server, url, getClockMs } = await bootTestServer();
    const nowSec = Math.floor(getClockMs() / 1000);
    const tok = makeValidToken("uid_same_user", nowSec, { name: "Commander" });

    // First session connects and joins
    const c1 = await connectClient(url, tok);
    socketsToClose.push(c1.socket);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    const init1P = waitForEvent(c1.socket, "init");
    c1.socket.emit("join", { name: "Commander" });
    const init1 = await init1P;
    expect(init1.session.generation).toBe(1);

    // Observer socket watches whether a bogus playerLeft fires during duplicate eviction
    const obsTok = makeValidToken("uid_observer", nowSec, { name: "Observer" });
    const obs = await connectClient(url, obsTok);
    socketsToClose.push(obs.socket);
    expect(obs.ok).toBe(true);
    if (!obs.ok) return;
    let bogusPlayerLeft = false;
    obs.socket.on("playerLeft", (leftCharId: string) => {
      if (leftCharId === init1.self.charId) bogusPlayerLeft = true;
    });

    // Listen for eviction on c1 before c2 connects
    const evictedP = waitForEvent(c1.socket, "sessionEvicted");
    const c1DisconnectedP = waitForEvent(c1.socket, "disconnect");

    // Second session for SAME UID connects -> immediately evicts c1
    const c2 = await connectClient(url, tok);
    socketsToClose.push(c2.socket);
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;

    const evicted = await evictedP;
    expect(evicted.code).toBe("session_evicted");
    expect(evicted.sessionId).toBe(init1.session.sessionId);

    // Stale action sent from c1 before teardown completes MUST be rejected (never applied)
    const staleResult = server.guard.validateAndApplyMove(
      "uid_same_user",
      { position: { x: 1, y: 5, z: 0 } },
      getClockMs() + 200,
      { socketId: c1.socket.id ?? "old", sessionId: init1.session.sessionId }
    );
    expect(staleResult.ok).toBe(false);
    if (!staleResult.ok) expect(staleResult.code).toBe("stale_session");

    // Wait for c1 disconnect to complete -> must NOT invalidate c2 or broadcast playerLeft
    await c1DisconnectedP;
    await new Promise((r) => setTimeout(r, 40));

    expect(bogusPlayerLeft).toBe(false);

    const init2P = waitForEvent(c2.socket, "init");
    c2.socket.emit("join", { name: "Commander" });
    const init2 = await init2P;
    expect(init2.session.generation).toBe(2);
    expect(init2.session.sessionId).not.toBe(init1.session.sessionId);
    expect(server.guard.isActiveSession("uid_same_user", c2.socket.id!, init2.session.sessionId)).toBe(true);
  });

  it("8. Enforces runtime token expiration and supports valid reauthentication while rejecting stale/mismatched reauth", async () => {
    const { url, getClockMs, advanceMs } = await bootTestServer();
    const startSec = Math.floor(getClockMs() / 1000);
    const shortTok = makeValidToken("uid_reauth", startSec, { ttlSec: 30, name: "Pilot" });

    const conn = await connectClient(url, shortTok);
    socketsToClose.push(conn.socket);
    expect(conn.ok).toBe(true);
    if (!conn.ok) return;

    const initP = waitForEvent(conn.socket, "init");
    conn.socket.emit("join", { name: "Pilot" });
    await initP;

    // Advance clock past token expiry (35 seconds)
    advanceMs(35_000);

    const expiredMoveP = waitForEvent(conn.socket, "moveRejected");
    const authExpiredP = waitForEvent(conn.socket, "authExpired");
    conn.socket.emit("move", { position: { x: 0.5, y: 5, z: 0 } });
    const [expiredMove, authExpired] = await Promise.all([expiredMoveP, authExpiredP]);
    expect(expiredMove.code).toBe("token_expired");
    expect(authExpired.code).toBe("token_expired");

    // Attempt reauthentication with another user's token -> rejected (identity_mismatch)
    const nowSec = Math.floor(getClockMs() / 1000);
    const otherUserTok = makeValidToken("uid_different_person", nowSec, { ttlSec: 300 });
    const mismatchP = waitForEvent(conn.socket, "reauthenticateResult");
    conn.socket.emit("reauthenticate", { token: otherUserTok });
    const mismatchRes = await mismatchP;
    expect(mismatchRes.ok).toBe(false);
    expect(mismatchRes.code).toBe("identity_mismatch");

    // Reauthenticate with fresh valid token for same UID -> succeeds
    const freshTok = makeValidToken("uid_reauth", nowSec, { ttlSec: 300 });
    const reauthP = waitForEvent(conn.socket, "reauthenticateResult");
    conn.socket.emit("reauthenticate", { token: freshTok });
    const reauthRes = await reauthP;
    expect(reauthRes.ok).toBe(true);
    expect(reauthRes.tokenExpSec).toBe(nowSec + 300);

    // Legitimate move now succeeds (verify via second observer receiving playerMoved)
    const obsTok = makeValidToken("uid_reauth_obs", nowSec, { ttlSec: 300 });
    const obs = await connectClient(url, obsTok);
    socketsToClose.push(obs.socket);
    expect(obs.ok).toBe(true);
    if (!obs.ok) return;

    advanceMs(200);
    const movedP = waitForEvent(obs.socket, "playerMoved");
    conn.socket.emit("move", { position: { x: 1, y: 5, z: 0 } });
    const moved = await movedP;
    expect(moved.position).toEqual({ x: 1, y: 5, z: 0 });
  });

  it("9-13. Rejects teleportation, worldModify, inventoryModify, balanceModify, unsettled trade, and duplicate txId", async () => {
    const { url, getClockMs, advanceMs } = await bootTestServer();
    const nowSec = Math.floor(getClockMs() / 1000);
    const tok = makeValidToken("uid_sec_checks", nowSec, { name: "Auditor" });

    const conn = await connectClient(url, tok);
    socketsToClose.push(conn.socket);
    expect(conn.ok).toBe(true);
    if (!conn.ok) return;

    const initP = waitForEvent(conn.socket, "init");
    conn.socket.emit("join", { name: "Auditor" });
    await initP;

    // 9. Teleport attempt rejected & snapped back
    advanceMs(100);
    const tpP = waitForEvent(conn.socket, "moveRejected");
    conn.socket.emit("move", { position: { x: 350, y: 5, z: 0 } });
    const tp = await tpP;
    expect(tp.code).toBe("speed_exceeded");
    expect(tp.position).toEqual({ x: 0, y: 5, z: 0 });

    // 10. Unauthorized worldModify rejected
    const worldP = waitForEvent(conn.socket, "worldModifyRejected");
    conn.socket.emit("worldModify", { x: 1, y: 1, z: 1, material: "gold" });
    const worldRes = await worldP;
    expect(worldRes.ok).toBe(false);
    expect(worldRes.code).toBe("unauthorized_world_modify");

    // 11. Unauthorized inventoryModify rejected
    const invP = waitForEvent(conn.socket, "inventoryModifyRejected");
    conn.socket.emit("inventoryModify", { item: "gold_bar", quantity: 999999 });
    const invRes = await invP;
    expect(invRes.ok).toBe(false);
    expect(invRes.code).toBe("unauthorized_inventory_modify");

    // 12a. Unauthorized balanceModify rejected
    const balP = waitForEvent(conn.socket, "balanceModifyRejected");
    conn.socket.emit("balanceModify", { deltaMicroDim: 999_000_000 });
    const balRes = await balP;
    expect(balRes.ok).toBe(false);
    expect(balRes.code).toBe("unauthorized_balance_modify");

    // 12b. Unsettled trade rejected honestly (never settled)
    let falselySettled = false;
    conn.socket.on("tradeExecuted", () => {
      falselySettled = true;
    });
    const trade1P = waitForEvent(conn.socket, "tradeRejected");
    conn.socket.emit("trade", { txId: "tx-e2e-0001", symbol: "DIM", amount: 50, type: "buy" });
    const trade1 = await trade1P;
    expect(trade1.ok).toBe(false);
    expect(trade1.settled).toBe(false);
    expect(trade1.code).toBe("settlement_not_enabled");
    expect(falselySettled).toBe(false);

    // 13. Duplicate txId rejected
    const trade2P = waitForEvent(conn.socket, "tradeRejected");
    conn.socket.emit("trade", { txId: "tx-e2e-0001", symbol: "DIM", amount: 50, type: "buy" });
    const trade2 = await trade2P;
    expect(trade2.ok).toBe(false);
    expect(trade2.settled).toBe(false);
    expect(trade2.code).toBe("duplicate_transaction");
  });

  it("14. Handles clean disconnect cleanup and reconnection preserving authoritative position without currency minting", async () => {
    const { server, url, getClockMs, advanceMs } = await bootTestServer();
    const nowSec = Math.floor(getClockMs() / 1000);
    const tok = makeValidToken("uid_recon", nowSec, { name: "Explorer" });

    const obs = await connectClient(url, makeValidToken("uid_recon_obs", nowSec));
    socketsToClose.push(obs.socket);
    expect(obs.ok).toBe(true);
    if (!obs.ok) return;

    const c1 = await connectClient(url, tok);
    socketsToClose.push(c1.socket);
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;

    const init1P = waitForEvent(c1.socket, "init");
    c1.socket.emit("join", { name: "Explorer" });
    const init1 = await init1P;

    // Move legitimately to (1.5, 5, 0.5)
    advanceMs(250);
    const movedP = waitForEvent(obs.socket, "playerMoved");
    c1.socket.emit("move", { position: { x: 1.5, y: 5, z: 0.5 } });
    await movedP;

    // Disconnect cleanly -> playerLeft emitted & active session cleaned up
    const leftP = waitForEvent(obs.socket, "playerLeft");
    c1.socket.disconnect();
    const leftCharId = await leftP;
    expect(leftCharId).toBe(init1.self.charId);
    expect(server.guard.playersByUid.has("uid_recon")).toBe(false);

    // Reconnect -> preserves last known authoritative position, increments generation, never mints currency
    const c2 = await connectClient(url, tok);
    socketsToClose.push(c2.socket);
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    const init2P = waitForEvent(c2.socket, "init");
    c2.socket.emit("join", { name: "Explorer" });
    const init2 = await init2P;
    expect(init2.self.position).toEqual({ x: 1.5, y: 5, z: 0.5 });
    expect(init2.session.generation).toBe(2);
    expect(init2.self.currency).toBeUndefined();
  });

  it("15a. Enforces per-socket event rate limiting", async () => {
    const { url, getClockMs } = await bootTestServer({ maxEventsPerSecond: 4 });
    const nowSec = Math.floor(getClockMs() / 1000);
    const tok = makeValidToken("uid_ratelimit", nowSec, { name: "Spammer" });

    const conn = await connectClient(url, tok);
    socketsToClose.push(conn.socket);
    expect(conn.ok).toBe(true);
    if (!conn.ok) return;

    const rateLimitedP = waitForEvent(conn.socket, "rateLimited");
    for (let i = 0; i < 8; i++) {
      conn.socket.emit("worldModify", { idx: i });
    }
    const limited = await rateLimitedP;
    expect(limited.ok).toBe(false);
    expect(limited.code).toBe("rate_limited");
  });

  it("15b. Validates PORT configuration, alternate ports, EADDRINUSE conflict, zero-leak /api/health, and production testAuth block", async () => {
    // Default port 3000
    expect(parseServerPort(undefined)).toBe(3000);
    expect(parseServerPort("")).toBe(3000);
    // Valid alternate port
    expect(parseServerPort("4179")).toBe(4179);
    // Invalid ports rejected cleanly
    expect(() => parseServerPort("not-a-port")).toThrow(InvalidPortError);
    expect(() => parseServerPort("-1")).toThrow(InvalidPortError);
    expect(() => parseServerPort("0")).toThrow(InvalidPortError);
    expect(() => parseServerPort("65536")).toThrow(InvalidPortError);
    expect(() => parseServerPort("3000.5")).toThrow(InvalidPortError);
    // Ephemeral port 0 allowed only when explicitly opted in for tests
    expect(parseServerPort(0, { allowEphemeral: true })).toBe(0);

    // Production hard-blocks testAuth config
    await expect(
      createTerraTradeServer({
        port: 0,
        allowEphemeralPort: true,
        nodeEnv: "production",
        testAuth: {
          projectId: TEST_PROJECT_ID,
          publicKeyResolver: async () => publicKey,
        },
      })
    ).rejects.toThrow(/strictly forbidden when NODE_ENV=production/i);

    // Boot server on an available explicit alternate port and verify zero-leak /api/health
    const probeSocket = net.createServer();
    const freePort = await new Promise<number>((resolve, reject) => {
      probeSocket.once("error", reject);
      probeSocket.listen(0, "127.0.0.1", () => {
        const addr = probeSocket.address();
        const p = typeof addr === "object" && addr ? addr.port : 0;
        probeSocket.close(() => resolve(p));
      });
    });

    const srv1 = await bootTestServer({ port: freePort, allowEphemeralPort: false });
    expect(srv1.port).toBe(freePort);

    const healthResp = await fetch(`http://127.0.0.1:${freePort}/api/health`);
    expect(healthResp.status).toBe(200);
    expect(healthResp.headers.get("x-powered-by")).toBeNull();
    const healthJson = await healthResp.json();
    expect(healthJson).toEqual({ ok: true, status: "healthy" });

    // Port conflict (EADDRINUSE) fails cleanly with structured errno
    const srv2 = await createTerraTradeServer({
      port: freePort,
      allowEphemeralPort: false,
      host: "127.0.0.1",
      enableViteDevMiddleware: false,
      serveStaticDist: false,
      testAuth: {
        projectId: TEST_PROJECT_ID,
        publicKeyResolver: async () => publicKey,
      },
      nodeEnv: "test",
    });
    serversToClose.push(srv2);
    await expect(srv2.start()).rejects.toMatchObject({ code: "EADDRINUSE" });
  });
});
