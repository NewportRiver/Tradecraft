// M1-C TerraTrade Security Module — isolated, independently testable auth, validation,
// anti-teleport movement checks, duplicate-transaction protection, and CORS policy.
import crypto from "node:crypto";

export interface VerifiedAuthIdentity {
  uid: string;
  charId: string;
  email?: string;
  name?: string;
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

export type MoveValidationResult =
  | { ok: true; position: Vec3; rotation: Vec3 }
  | (ValidationFailure & { authoritativePosition?: Vec3 });

export interface TradeValidationResult {
  ok: false; // M1 restriction: no authoritative settlement yet — never falsely report settled
  settled: false;
  code: "invalid_payload" | "duplicate_transaction" | "settlement_not_enabled";
  reason: string;
  txId?: string;
}

// ---- Permanent character ID derivation (deterministic per Firebase UID, never socket.id) --------

export function derivePermanentCharId(uid: string): string {
  const hash = crypto.createHash("sha256").update(`tradecraft:char:${uid}`).digest("hex").slice(0, 12);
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

// ---- Strict Origin / CORS Validation (eliminates wildcard '*' on authenticated sockets) ---------

export function buildAllowedOrigins(env: Record<string, string | undefined> = process.env): Set<string> {
  const allowed = new Set<string>([
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://localhost:3000",
  ]);
  const addUrl = (raw?: string) => {
    if (!raw) return;
    try {
      allowed.add(new URL(raw).origin);
    } catch { /* ignore malformed env entry */ }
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

// ---- Firebase ID Token Cryptographic Verification (RS256 against Google JWKS, zero secrets) -----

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

async function fetchGooglePublicKeys(fetchFn: typeof fetch = fetch): Promise<Map<string, crypto.KeyObject>> {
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
    return { ok: false, code: "malformed_token", reason: "Unable to decode JWT header or payload." };
  }
  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    return { ok: false, code: "invalid_alg", reason: "Unsupported JWT algorithm or missing key ID." };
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
    return { ok: false, code: "invalid_subject", reason: "Token subject (uid) is missing or invalid." };
  }
  if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
    return { ok: false, code: "token_expired", reason: "Authentication token has expired." };
  }
  if (typeof payload.iat !== "number" || payload.iat > nowSec + 300) {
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
    return { ok: false, code: "key_lookup_failed", reason: "Could not retrieve signing certificates." };
  }

  if (!keyObj) {
    return { ok: false, code: "unknown_kid", reason: "Token signed by unknown key ID." };
  }

  const signingInput = Buffer.from(`${headerSeg}.${payloadSeg}`, "ascii");
  const signature = Buffer.from(sigSeg, "base64url");
  const validSig = crypto.verify("RSA-SHA256", signingInput, keyObj, signature);
  if (!validSig) {
    return { ok: false, code: "invalid_signature", reason: "Token signature verification failed." };
  }

  return {
    ok: true,
    identity: {
      uid: payload.sub,
      charId: derivePermanentCharId(payload.sub),
      email: typeof payload.email === "string" ? payload.email : undefined,
      name: typeof payload.name === "string" ? sanitizeDisplayName(payload.name) : undefined,
    },
  };
}

// ---- Numeric & Coordinate Validators ------------------------------------------------------------

const WORLD_BOUND_M = 500; // Matches current TerraTrade 1000x1000 ground plane [-500, +500]
const MAX_ELEVATION_M = 200;
const MIN_ELEVATION_M = -50;
const MAX_SPEED_MPS = 15; // Generous ceiling over nominal ~6 m/s movement to allow normal jitter
const BASE_STEP_GRACE_M = 2.0; // Grace distance for first move / minor packet bursts

export function isValidVec3(v: unknown): v is Vec3 {
  if (!v || typeof v !== "object") return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o.x === "number" && Number.isFinite(o.x) &&
    typeof o.y === "number" && Number.isFinite(o.y) &&
    typeof o.z === "number" && Number.isFinite(o.z)
  );
}

// ---- Authoritative Session Player & Transaction Guard -------------------------------------------

export interface AuthoritativePlayerRecord {
  uid: string;
  charId: string;
  socketId: string;
  name: string;
  position: Vec3;
  rotation: Vec3;
  lastMoveAtMs: number;
  joinedAtMs: number;
}

export class SessionSecurityGuard {
  playersByUid = new Map<string, AuthoritativePlayerRecord>();
  seenTxIds = new Map<string, Set<string>>();
  private readonly maxSeenTxPerUser = 500;

  registerSession(identity: VerifiedAuthIdentity, socketId: string, requestedName?: unknown, nowMs = Date.now()): AuthoritativePlayerRecord {
    const existing = this.playersByUid.get(identity.uid);
    const name = sanitizeDisplayName(requestedName ?? identity.name ?? existing?.name, "Citizen");
    const rec: AuthoritativePlayerRecord = {
      uid: identity.uid,
      charId: identity.charId,
      socketId,
      name,
      // Preserve last known authoritative position on reconnect within same server uptime; never mint currency
      position: existing ? { ...existing.position } : { x: 0, y: 5, z: 0 },
      rotation: existing ? { ...existing.rotation } : { x: 0, y: 0, z: 0 },
      lastMoveAtMs: nowMs,
      joinedAtMs: existing?.joinedAtMs ?? nowMs,
    };
    this.playersByUid.set(identity.uid, rec);
    return rec;
  }

  disconnectSocket(uid: string, socketId: string): boolean {
    const rec = this.playersByUid.get(uid);
    if (!rec || rec.socketId !== socketId) return false;
    this.playersByUid.delete(uid);
    return true;
  }

  publicSnapshot(): Record<string, { id: string; charId: string; name: string; position: Vec3; rotation: Vec3 }> {
    const out: Record<string, { id: string; charId: string; name: string; position: Vec3; rotation: Vec3 }> = {};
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

  validateAndApplyMove(uid: string, payload: unknown, nowMs = Date.now()): MoveValidationResult {
    const player = this.playersByUid.get(uid);
    if (!player) {
      return { ok: false, code: "unregistered_session", reason: "Session has not joined." };
    }
    if (!payload || typeof payload !== "object") {
      return { ok: false, code: "invalid_payload", reason: "Move payload must be an object.", authoritativePosition: { ...player.position } };
    }
    const p = payload as Record<string, unknown>;
    if (!isValidVec3(p.position)) {
      return { ok: false, code: "invalid_coordinates", reason: "Move position must contain finite x, y, z numbers.", authoritativePosition: { ...player.position } };
    }
    const pos = p.position;
    if (
      Math.abs(pos.x) > WORLD_BOUND_M ||
      Math.abs(pos.z) > WORLD_BOUND_M ||
      pos.y < MIN_ELEVATION_M ||
      pos.y > MAX_ELEVATION_M
    ) {
      return { ok: false, code: "out_of_bounds", reason: "Move position exceeds world bounds.", authoritativePosition: { ...player.position } };
    }
    const rot: Vec3 = isValidVec3(p.rotation) ? { x: p.rotation.x, y: p.rotation.y, z: p.rotation.z } : { x: 0, y: 0, z: 0 };

    // Rate limit excessive client emit spam (> 40 Hz -> drop quietly without moving)
    const elapsedMs = Math.max(0, nowMs - player.lastMoveAtMs);
    if (elapsedMs < 25) {
      return { ok: false, code: "rate_limited", reason: "Movement updates throttled.", authoritativePosition: { ...player.position } };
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
   * Hardened M1 trade handler:
   * - Validates strict payload structure & positive integer quantities
   * - Rejects duplicate transaction IDs (idempotency guard)
   * - Refuses to represent unsettled prototype trades as settled authoritative transactions
   */
  validateTradeRequest(uid: string, payload: unknown): TradeValidationResult {
    if (!this.playersByUid.has(uid)) {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Authenticated session must join before trading." };
    }
    if (!payload || typeof payload !== "object") {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Trade payload must be an object." };
    }
    const t = payload as Record<string, unknown>;
    if (typeof t.txId !== "string" || t.txId.trim().length < 4 || t.txId.length > 128) {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Trade request requires a unique txId (4-128 chars)." };
    }
    if (typeof t.symbol !== "string" || !/^[A-Z0-9._-]{1,16}$/.test(t.symbol)) {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Invalid trade symbol." };
    }
    if (typeof t.amount !== "number" || !Number.isSafeInteger(t.amount) || t.amount <= 0) {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Trade amount must be a positive safe integer." };
    }
    if (t.type !== "buy" && t.type !== "sell") {
      return { ok: false, settled: false, code: "invalid_payload", reason: "Trade type must be 'buy' or 'sell'." };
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
      reason: "Authoritative DIM exchange settlement is not enabled in M1; prototype trade was not settled.",
      txId: t.txId,
    };
  }
}
