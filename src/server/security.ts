// M1.1 TerraTrade Security Module — isolated, independently testable auth,
// validated PORT parsing, session lifecycle & eviction, token expiry/reauth,
// anti-teleport movement checks, rate limiting, duplicate-tx protection, and CORS policy.
import crypto from "node:crypto";

export interface VerifiedAuthIdentity {
  uid: string;
  charId: string;
  email?: string;
  name?: string;
  expSec?: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface MovePayload {
  position: Vec3;
  rotation?: Vec3;
}

export interface TradeRequestPayload {
  txId: string;
  symbol: string;
  amount: number;
  type: "buy" | "sell";
}

export interface ValidationFailure {
  ok: false;
  code: string;
  reason: string;
}

export interface SessionContext {
  socketId: string;
  sessionId: string;
}

export type MoveValidationResult =
  | { ok: true; position: Vec3; rotation: Vec3 }
  | (ValidationFailure & { authoritativePosition?: Vec3 });

export interface TradeValidationResult {
  ok: false; // M1/M1.1 restriction: no authoritative settlement yet — never falsely report settled
  settled: false;
  code:
    | "invalid_payload"
    | "duplicate_transaction"
    | "settlement_not_enabled"
    | "unregistered_session"
    | "stale_session"
    | "token_expired";
  reason: string;
  txId?: string;
}

export interface TestAuthConfig {
  projectId: string;
  publicKeyResolver: (kid: string) => Promise<crypto.KeyObject | undefined>;
  nowSecProvider?: () => number;
}

export class InvalidPortError extends Error {
  readonly code = "invalid_port";
  constructor(message: string) {
    super(message);
    this.name = "InvalidPortError";
  }
}

// ---- Strict PORT environment variable parsing & validation ------------------------------------

export function parseServerPort(
  rawPort: string | number | undefined,
  options: { defaultPort?: number; allowEphemeral?: boolean } = {}
): number {
  const defaultPort = options.defaultPort ?? 3000;
  const allowEphemeral = options.allowEphemeral ?? false;
  const minPort = allowEphemeral ? 0 : 1;

  if (rawPort === undefined || rawPort === null) {
    return defaultPort;
  }

  let parsed: number;
  if (typeof rawPort === "number") {
    if (!Number.isInteger(rawPort)) {
      throw new InvalidPortError(`Invalid PORT value '${rawPort}': must be an integer.`);
    }
    parsed = rawPort;
  } else if (typeof rawPort === "string") {
    const trimmed = rawPort.trim();
    if (trimmed === "") {
      return defaultPort;
    }
    if (!/^\d+$/.test(trimmed)) {
      throw new InvalidPortError(
        `Invalid PORT value '${trimmed}': must be a base-10 integer between ${minPort} and 65535.`
      );
    }
    parsed = Number(trimmed);
  } else {
    throw new InvalidPortError("Invalid PORT value: expected string or integer.");
  }

  if (!Number.isSafeInteger(parsed) || parsed < minPort || parsed > 65535) {
    throw new InvalidPortError(
      `Invalid PORT value '${parsed}': must be between ${minPort} and 65535.`
    );
  }

  return parsed;
}

// ---- Guard blocking test-only auth configuration in production --------------------------------

export function validateTestAuthConfig(
  testAuth: TestAuthConfig | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV
): void {
  if (!testAuth) return;
  if (nodeEnv === "production") {
    throw new Error(
      "Test authentication configuration is strictly forbidden when NODE_ENV=production."
    );
  }
}

// ---- Permanent character ID derivation (deterministic per Firebase UID, never socket.id) ------

export function derivePermanentCharId(uid: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(`tradecraft:char:${uid}`)
    .digest("hex")
    .slice(0, 12);
  return `chr_${hash}`;
}

export function sanitizeDisplayName(raw: unknown, fallback = "Citizen"): string {
  if (typeof raw !== "string") return fallback;
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, "")
    .trim()
    .slice(0, 32);
  return cleaned.length > 0 ? cleaned : fallback;
}

// ---- Strict Origin / CORS Validation (eliminates wildcard '*' on authenticated sockets) -------

export function buildAllowedOrigins(
  env: Record<string, string | undefined> = process.env,
  listenPort?: number
): Set<string> {
  const allowed = new Set<string>([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://localhost:3000",
  ]);
  if (typeof listenPort === "number" && Number.isInteger(listenPort) && listenPort > 0) {
    allowed.add(`http://localhost:${listenPort}`);
    allowed.add(`http://127.0.0.1:${listenPort}`);
    allowed.add(`https://localhost:${listenPort}`);
  }
  const addUrl = (raw?: string) => {
    if (!raw) return;
    try {
      allowed.add(new URL(raw).origin);
    } catch {
      /* ignore malformed env entry */
    }
  };
  addUrl(env.APP_URL);
  if (env.ALLOWED_ORIGINS) {
    for (const part of env.ALLOWED_ORIGINS.split(",")) addUrl(part.trim());
  }
  return allowed;
}

export function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: Set<string>,
  hostHeader?: string
): boolean {
  // Same-origin non-CORS requests or server-side probes without Origin header
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  if (hostHeader) {
    try {
      const parsed = new URL(origin);
      if (parsed.host === hostHeader) return true;
    } catch {
      return false;
    }
  }
  return false;
}

// ---- Firebase ID Token Cryptographic Verification (RS256 against Google JWKS, zero secrets) ---

interface GoogleJwk {
  kid: string;
  kty: string;
  alg?: string;
  n: string;
  e: string;
}

interface JwksCache {
  keys: Map<string, crypto.KeyObject>;
  expiresAtMs: number;
}

const GOOGLE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

let jwksCache: JwksCache = { keys: new Map(), expiresAtMs: 0 };

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const buf = Buffer.from(segment, "base64url");
    return JSON.parse(buf.toString("utf8")) as T;
  } catch {
    return null;
  }
}

async function fetchGooglePublicKeys(
  fetchFn: typeof fetch = fetch
): Promise<Map<string, crypto.KeyObject>> {
  const now = Date.now();
  if (jwksCache.keys.size > 0 && now < jwksCache.expiresAtMs) {
    return jwksCache.keys;
  }
  const resp = await fetchFn(GOOGLE_JWKS_URL);
  if (!resp.ok) {
    throw new Error(`Failed to fetch Firebase JWKS (HTTP ${resp.status})`);
  }
  const body = (await resp.json()) as { keys?: GoogleJwk[] };
  const keys = new Map<string, crypto.KeyObject>();
  for (const jwk of body.keys ?? []) {
    if (jwk.kid && jwk.kty === "RSA" && jwk.n && jwk.e) {
      keys.set(
        jwk.kid,
        crypto.createPublicKey({
          key: { kty: "RSA", n: jwk.n, e: jwk.e },
          format: "jwk",
        })
      );
    }
  }
  const cc = resp.headers.get("cache-control") ?? "";
  const match = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = match ? Math.max(60, Math.min(86400, Number(match[1]))) : 3600;
  jwksCache = { keys, expiresAtMs: now + maxAgeSec * 1000 };
  return keys;
}

export interface VerifyTokenOptions {
  projectId: string;
  nowSec?: number;
  publicKeyResolver?: (kid: string) => Promise<crypto.KeyObject | undefined>;
}

export async function verifyFirebaseIdToken(
  token: unknown,
  opts: VerifyTokenOptions
): Promise<{ ok: true; identity: VerifiedAuthIdentity } | ValidationFailure> {
  if (typeof token !== "string" || token.length < 32 || token.length > 8192) {
    return { ok: false, code: "missing_token", reason: "Authentication token is required." };
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, code: "malformed_token", reason: "Malformed JWT structure." };
  }
  const [headerSeg, payloadSeg, sigSeg] = parts as [string, string, string];
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    name?: string;
  }>(payloadSeg);

  if (!header || !payload) {
    return {
      ok: false,
      code: "malformed_token",
      reason: "Unable to decode JWT header or payload.",
    };
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return {
      ok: false,
      code: "invalid_alg",
      reason: "Unsupported JWT algorithm or missing key ID.",
    };
  }

  const nowSec = opts.nowSec ?? Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${opts.projectId}`;
  if (payload.aud !== opts.projectId) {
    return { ok: false, code: "invalid_audience", reason: "Token audience mismatch." };
  }
  if (payload.iss !== expectedIss) {
    return { ok: false, code: "invalid_issuer", reason: "Token issuer mismatch." };
  }
  if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
    return {
      ok: false,
      code: "invalid_subject",
      reason: "Token subject (uid) is missing or invalid.",
    };
  }
  if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp) || payload.exp <= nowSec) {
    return { ok: false, code: "token_expired", reason: "Authentication token has expired." };
  }
  if (
    typeof payload.iat !== "number" ||
    !Number.isFinite(payload.iat) ||
    payload.iat > nowSec + 300
  ) {
    return { ok: false, code: "invalid_iat", reason: "Token issued-at timestamp is invalid." };
  }

  let keyObj: crypto.KeyObject | undefined;
  try {
    if (opts.publicKeyResolver) {
      keyObj = await opts.publicKeyResolver(header.kid);
    } else {
      const keys = await fetchGooglePublicKeys();
      keyObj = keys.get(header.kid);
    }
  } catch {
    return {
      ok: false,
      code: "key_lookup_failed",
      reason: "Could not retrieve signing certificates.",
    };
  }

  if (!keyObj) {
    return { ok: false, code: "unknown_kid", reason: "Token signed by unknown key ID." };
  }

  const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, "ascii");
  const signature = Buffer.from(sigSeg, "base64url");
  const validSig = crypto.verify("RSA-SHA256", signingInput, keyObj, signature);
  if (!validSig) {
    return {
      ok: false,
      code: "invalid_signature",
      reason: "Token signature verification failed.",
    };
  }

  return {
    ok: true,
    identity: {
      uid: payload.sub,
      charId: derivePermanentCharId(payload.sub),
      email: typeof payload.email === "string" ? payload.email : undefined,
      name: typeof payload.name === "string" ? sanitizeDisplayName(payload.name) : undefined,
      expSec: payload.exp,
    },
  };
}

// ---- Numeric & Coordinate Validators ----------------------------------------------------------

const WORLD_BOUND_M = 500; // Matches current TerraTrade 1000x1000 ground plane [-500, +500]
const MAX_ELEVATION_M = 200;
const MIN_ELEVATION_M = -50;
const MAX_SPEED_MPS = 15; // Generous ceiling over nominal ~6 m/s movement to allow normal jitter
const BASE_STEP_GRACE_M = 2.0; // Grace distance for first move / minor packet bursts

export function isValidVec3(v: unknown): v is Vec3 {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.x === "number" &&
    Number.isFinite(o.x) &&
    typeof o.y === "number" &&
    Number.isFinite(o.y) &&
    typeof o.z === "number" &&
    Number.isFinite(o.z)
  );
}

// ---- Authoritative Session Lifecycle, Eviction, Rate Limiting & Transaction Guard -------------

export interface AuthoritativePlayerRecord {
  uid: string;
  charId: string;
  socketId: string;
  sessionId: string;
  sessionGeneration: number;
  tokenExpSec: number;
  name: string;
  position: Vec3;
  rotation: Vec3;
  lastMoveAtMs: number;
  joinedAtMs: number;
  authenticatedAtMs: number;
  eventWindowStartMs: number;
  eventCountInWindow: number;
}

export interface EvictedSessionInfo {
  socketId: string;
  sessionId: string;
  generation: number;
}

export interface SessionRegistrationResult {
  record: AuthoritativePlayerRecord;
  evicted?: EvictedSessionInfo;
}

export interface SessionSecurityGuardOptions {
  maxEventsPerSecond?: number;
}

export class SessionSecurityGuard {
  playersByUid = new Map<string, AuthoritativePlayerRecord>();
  lastKnownPositionByUid = new Map<string, { position: Vec3; rotation: Vec3; name: string }>();
  generationByUid = new Map<string, number>();
  seenTxIds = new Map<string, Set<string>>();
  private readonly maxSeenTxPerUser = 500;
  private readonly maxEventsPerSecond: number;

  constructor(options: SessionSecurityGuardOptions = {}) {
    this.maxEventsPerSecond = options.maxEventsPerSecond ?? 25;
  }

  /**
   * Registers a verified session, enforcing strict single-active-session semantics per UID.
   * Atomically replaces any previous active session and returns evicted socket metadata so the
   * server can notify and disconnect the superseded socket without racing against the new session.
   */
  registerSessionWithEviction(
    identity: VerifiedAuthIdentity,
    socketId: string,
    requestedName?: unknown,
    nowMs = Date.now()
  ): SessionRegistrationResult {
    const existing = this.playersByUid.get(identity.uid);
    const archived = this.lastKnownPositionByUid.get(identity.uid);
    const nextGeneration = (this.generationByUid.get(identity.uid) ?? 0) + 1;
    this.generationByUid.set(identity.uid, nextGeneration);

    let evicted: EvictedSessionInfo | undefined;
    if (existing && existing.socketId !== socketId) {
      evicted = {
        socketId: existing.socketId,
        sessionId: existing.sessionId,
        generation: existing.sessionGeneration,
      };
    }

    const sessionId = `sess_${crypto.randomBytes(8).toString("hex")}`;
    const name = sanitizeDisplayName(
      requestedName ?? identity.name ?? existing?.name ?? archived?.name,
      "Citizen"
    );
    const tokenExpSec = identity.expSec ?? Math.floor(nowMs / 1000) + 3600;

    const priorPos = existing?.position ?? archived?.position;
    const priorRot = existing?.rotation ?? archived?.rotation;

    const record: AuthoritativePlayerRecord = {
      uid: identity.uid,
      charId: identity.charId,
      socketId,
      sessionId,
      sessionGeneration: nextGeneration,
      tokenExpSec,
      name,
      // Preserve last known authoritative position on reconnect within same server uptime; never mint currency
      position: priorPos ? { ...priorPos } : { x: 0, y: 5, z: 0 },
      rotation: priorRot ? { ...priorRot } : { x: 0, y: 0, z: 0 },
      lastMoveAtMs: nowMs,
      joinedAtMs: existing?.joinedAtMs ?? nowMs,
      authenticatedAtMs: nowMs,
      eventWindowStartMs: nowMs,
      eventCountInWindow: 0,
    };

    this.playersByUid.set(identity.uid, record);
    return { record, evicted };
  }

  registerSession(
    identity: VerifiedAuthIdentity,
    socketId: string,
    requestedName?: unknown,
    nowMs = Date.now()
  ): AuthoritativePlayerRecord {
    return this.registerSessionWithEviction(identity, socketId, requestedName, nowMs).record;
  }

  isActiveSession(uid: string, socketId: string, sessionId: string): boolean {
    const rec = this.playersByUid.get(uid);
    return Boolean(rec && rec.socketId === socketId && rec.sessionId === sessionId);
  }

  assertActiveSession(
    uid: string,
    socketId: string,
    sessionId: string,
    nowMs = Date.now()
  ): { ok: true; record: AuthoritativePlayerRecord } | ValidationFailure {
    const rec = this.playersByUid.get(uid);
    if (!rec) {
      return { ok: false, code: "unregistered_session", reason: "Session has not joined." };
    }
    if (rec.socketId !== socketId || rec.sessionId !== sessionId) {
      return {
        ok: false,
        code: "stale_session",
        reason: "Session has been superseded or evicted.",
      };
    }
    const nowSec = Math.floor(nowMs / 1000);
    if (nowSec >= rec.tokenExpSec) {
      return {
        ok: false,
        code: "token_expired",
        reason: "Authentication token has expired; reauthentication required.",
      };
    }
    return { ok: true, record: rec };
  }

  updateDisplayName(
    uid: string,
    socketId: string,
    sessionId: string,
    requestedName: unknown,
    nowMs = Date.now()
  ): { ok: true; record: AuthoritativePlayerRecord } | ValidationFailure {
    const check = this.assertActiveSession(uid, socketId, sessionId, nowMs);
    if (!check.ok) return check;
    if (requestedName !== undefined) {
      check.record.name = sanitizeDisplayName(requestedName, check.record.name);
    }
    return { ok: true, record: check.record };
  }

  /**
   * Reauthenticates an existing active session with a fresh verified token for the same UID.
   * Evicted/stale sockets cannot resurrect themselves via reauthentication.
   */
  reauthenticateSession(
    uid: string,
    socketId: string,
    sessionId: string,
    newIdentity: VerifiedAuthIdentity,
    nowMs = Date.now()
  ): { ok: true; record: AuthoritativePlayerRecord } | ValidationFailure {
    if (newIdentity.uid !== uid) {
      return {
        ok: false,
        code: "identity_mismatch",
        reason: "Reauthentication token subject does not match active session identity.",
      };
    }
    const rec = this.playersByUid.get(uid);
    if (!rec) {
      return { ok: false, code: "unregistered_session", reason: "Session is no longer active." };
    }
    if (rec.socketId !== socketId || rec.sessionId !== sessionId) {
      return {
        ok: false,
        code: "stale_session",
        reason: "Evicted or stale session cannot reauthenticate.",
      };
    }
    const nowSec = Math.floor(nowMs / 1000);
    const nextExp = newIdentity.expSec ?? nowSec + 3600;
    if (nextExp <= nowSec) {
      return {
        ok: false,
        code: "token_expired",
        reason: "Reauthentication token is already expired.",
      };
    }
    rec.tokenExpSec = nextExp;
    rec.authenticatedAtMs = nowMs;
    return { ok: true, record: rec };
  }

  /**
   * Disconnect cleanup guarded by both socketId and sessionId.
   * Guarantees that a delayed disconnect from an evicted older socket NEVER invalidates
   * or removes a newer authorized session (concurrent session race protection).
   */
  disconnectSocket(uid: string, socketId: string, sessionId?: string): boolean {
    const rec = this.playersByUid.get(uid);
    if (!rec || rec.socketId !== socketId) return false;
    if (sessionId !== undefined && rec.sessionId !== sessionId) return false;
    this.lastKnownPositionByUid.set(uid, {
      position: { ...rec.position },
      rotation: { ...rec.rotation },
      name: rec.name,
    });
    this.playersByUid.delete(uid);
    return true;
  }

  checkEventRateLimit(
    uid: string,
    socketId: string,
    sessionId: string,
    nowMs = Date.now()
  ): { ok: true; record: AuthoritativePlayerRecord } | ValidationFailure {
    const check = this.assertActiveSession(uid, socketId, sessionId, nowMs);
    if (!check.ok) return check;
    const rec = check.record;
    if (nowMs - rec.eventWindowStartMs >= 1000) {
      rec.eventWindowStartMs = nowMs;
      rec.eventCountInWindow = 0;
    }
    rec.eventCountInWindow += 1;
    if (rec.eventCountInWindow > this.maxEventsPerSecond) {
      return {
        ok: false,
        code: "rate_limited",
        reason: `Event rate limit (${this.maxEventsPerSecond}/s) exceeded.`,
      };
    }
    return { ok: true, record: rec };
  }

  publicSnapshot(): Record<
    string,
    { id: string; charId: string; name: string; position: Vec3; rotation: Vec3 }
  > {
    const out: Record<
      string,
      { id: string; charId: string; name: string; position: Vec3; rotation: Vec3 }
    > = {};
    for (const p of this.playersByUid.values()) {
      out[p.charId] = {
        id: p.charId,
        charId: p.charId,
        name: p.name,
        position: { ...p.position },
        rotation: { ...p.rotation },
      };
    }
    return out;
  }

  validateAndApplyMove(
    uid: string,
    payload: unknown,
    nowMs = Date.now(),
    sessionCtx?: SessionContext
  ): MoveValidationResult {
    let player: AuthoritativePlayerRecord | undefined;
    if (sessionCtx) {
      const check = this.assertActiveSession(
        uid,
        sessionCtx.socketId,
        sessionCtx.sessionId,
        nowMs
      );
      if (!check.ok) {
        return check;
      }
      player = check.record;
    } else {
      player = this.playersByUid.get(uid);
      if (!player) {
        return { ok: false, code: "unregistered_session", reason: "Session has not joined." };
      }
    }

    if (!payload || typeof payload !== "object") {
      return {
        ok: false,
        code: "invalid_payload",
        reason: "Move payload must be an object.",
        authoritativePosition: { ...player.position },
      };
    }
    const p = payload as Record<string, unknown>;
    if (!isValidVec3(p.position)) {
      return {
        ok: false,
        code: "invalid_coordinates",
        reason: "Move position must contain finite x, y, z numbers.",
        authoritativePosition: { ...player.position },
      };
    }
    const pos = p.position;
    if (
      Math.abs(pos.x) > WORLD_BOUND_M ||
      Math.abs(pos.z) > WORLD_BOUND_M ||
      pos.y < MIN_ELEVATION_M ||
      pos.y > MAX_ELEVATION_M
    ) {
      return {
        ok: false,
        code: "out_of_bounds",
        reason: "Move position exceeds world bounds.",
        authoritativePosition: { ...player.position },
      };
    }
    const rot: Vec3 = isValidVec3(p.rotation)
      ? { x: p.rotation.x, y: p.rotation.y, z: p.rotation.z }
      : { x: 0, y: 0, z: 0 };

    // Rate limit excessive client emit spam (> 40 Hz -> drop quietly without moving)
    const elapsedMs = Math.max(0, nowMs - player.lastMoveAtMs);
    if (elapsedMs < 25) {
      return {
        ok: false,
        code: "rate_limited",
        reason: "Movement updates throttled.",
        authoritativePosition: { ...player.position },
      };
    }

    const dx = pos.x - player.position.x;
    const dy = pos.y - player.position.y;
    const dz = pos.z - player.position.z;
    const dist = Math.hypot(dx, dy, dz);
    const maxAllowed = BASE_STEP_GRACE_M + (elapsedMs / 1000) * MAX_SPEED_MPS;
    if (dist > maxAllowed) {
      return {
        ok: false,
        code: "speed_exceeded",
        reason: `Displacement ${dist.toFixed(2)}m exceeds allowed ${maxAllowed.toFixed(2)}m.`,
        authoritativePosition: { ...player.position },
      };
    }

    player.position = { x: pos.x, y: pos.y, z: pos.z };
    player.rotation = rot;
    player.lastMoveAtMs = nowMs;
    return { ok: true, position: { ...player.position }, rotation: { ...player.rotation } };
  }

  /**
   * Hardened M1/M1.1 trade handler:
   * - Verifies active, non-expired session when sessionCtx is supplied
   * - Validates strict payload structure & positive integer quantities
   * - Rejects duplicate transaction IDs (idempotency guard)
   * - Refuses to represent unsettled prototype trades as settled authoritative transactions
   */
  validateTradeRequest(
    uid: string,
    payload: unknown,
    nowMs = Date.now(),
    sessionCtx?: SessionContext
  ): TradeValidationResult {
    if (sessionCtx) {
      const check = this.assertActiveSession(
        uid,
        sessionCtx.socketId,
        sessionCtx.sessionId,
        nowMs
      );
      if (!check.ok) {
        return {
          ok: false,
          settled: false,
          code: check.code as "unregistered_session" | "stale_session" | "token_expired",
          reason: check.reason,
        };
      }
    } else if (!this.playersByUid.has(uid)) {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Authenticated session must join before trading.",
      };
    }

    if (!payload || typeof payload !== "object") {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Trade payload must be an object.",
      };
    }
    const t = payload as Record<string, unknown>;
    if (typeof t.txId !== "string" || t.txId.trim().length < 4 || t.txId.length > 128) {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Trade request requires a unique txId (4-128 chars).",
      };
    }
    if (typeof t.symbol !== "string" || !/^[A-Z0-9._-]{1,16}$/.test(t.symbol)) {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Invalid trade symbol.",
      };
    }
    if (typeof t.amount !== "number" || !Number.isSafeInteger(t.amount) || t.amount <= 0) {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Trade amount must be a positive safe integer.",
      };
    }
    if (t.type !== "buy" && t.type !== "sell") {
      return {
        ok: false,
        settled: false,
        code: "invalid_payload",
        reason: "Trade type must be 'buy' or 'sell'.",
      };
    }

    let seen = this.seenTxIds.get(uid);
    if (!seen) {
      seen = new Set<string>();
      this.seenTxIds.set(uid, seen);
    }
    if (seen.has(t.txId)) {
      return {
        ok: false,
        settled: false,
        code: "duplicate_transaction",
        reason: `Duplicate transaction id '${t.txId}' rejected.`,
        txId: t.txId,
      };
    }
    seen.add(t.txId);
    if (seen.size > this.maxSeenTxPerUser) {
      const oldest = seen.values().next().value;
      if (oldest) seen.delete(oldest);
    }

    return {
      ok: false,
      settled: false,
      code: "settlement_not_enabled",
      reason:
        "Authoritative DIM exchange settlement is not enabled in M1.1; prototype trade was not settled.",
      txId: t.txId,
    };
  }

  /**
   * Explicitly denies direct client attempts to mutate world, inventory, or balances.
   * First enforces active/non-expired session validation so stale or expired sockets
   * receive accurate session lifecycle rejections.
   */
  rejectUnauthorizedMutation(
    uid: string,
    mutationType: "world_modify" | "inventory_modify" | "balance_modify",
    nowMs = Date.now(),
    sessionCtx?: SessionContext
  ): ValidationFailure {
    if (sessionCtx) {
      const check = this.assertActiveSession(
        uid,
        sessionCtx.socketId,
        sessionCtx.sessionId,
        nowMs
      );
      if (!check.ok) return check;
    } else if (!this.playersByUid.has(uid)) {
      return { ok: false, code: "unregistered_session", reason: "Session has not joined." };
    }

    const reasons: Record<typeof mutationType, string> = {
      world_modify:
        "Direct client world mutations are disabled; authoritative simulation commands arrive in M2/M3.",
      inventory_modify:
        "Direct client inventory mutations are disabled; authoritative inventory changes require server validation.",
      balance_modify:
        "Direct client balance mutations are disabled; financial balances are governed solely by the authoritative MoneyLedger.",
    };

    return {
      ok: false,
      code: `unauthorized_${mutationType}`,
      reason: reasons[mutationType],
    };
  }
}
