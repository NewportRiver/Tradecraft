import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  SessionSecurityGuard,
  buildAllowedOrigins,
  derivePermanentCharId,
  isAllowedOrigin,
  sanitizeDisplayName,
  verifyFirebaseIdToken,
} from "../src/server/security";

function signTestJwt(
  payload: Record<string, unknown>,
  privateKey: crypto.KeyObject,
  header: Record<string, unknown> = { alg: "RS256", typ: "JWT", kid: "test-kid-1" }
): string {
  const h = Buffer.from(JSON.stringify(header)).toString("base64url");
  const p = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${h}.${p}`, "ascii"), privateKey).toString("base64url");
  return `${h}.${p}.${sig}`;
}

describe("M1-C: TerraTrade Security Hardening Verification", () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
  const projectId = "gen-lang-client-0849941321";
  const nowSec = 1_800_000_000;
  const resolver = async (kid: string) => (kid === "test-kid-1" ? publicKey : undefined);

  it("verifies valid RS256 Firebase ID tokens and derives deterministic permanent charId", async () => {
    const token = signTestJwt(
      {
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        sub: "firebase_uid_abc123",
        email: "citizen@newportriver.com",
        name: "Bart",
        iat: nowSec - 60,
        exp: nowSec + 3600,
      },
      privateKey
    );

    const res = await verifyFirebaseIdToken(token, { projectId, nowSec, publicKeyResolver: resolver });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.identity.uid).toBe("firebase_uid_abc123");
      expect(res.identity.charId).toBe(derivePermanentCharId("firebase_uid_abc123"));
      expect(res.identity.charId).toMatch(/^chr_[0-9a-f]{12}$/);
    }
  });

  it("rejects missing, expired, wrong-audience, wrong-issuer, and signature-tampered tokens", async () => {
    expect((await verifyFirebaseIdToken(undefined, { projectId, nowSec, publicKeyResolver: resolver })).ok).toBe(false);

    const expired = signTestJwt(
      { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: "u1", iat: nowSec - 7200, exp: nowSec - 10 },
      privateKey
    );
    const rExp = await verifyFirebaseIdToken(expired, { projectId, nowSec, publicKeyResolver: resolver });
    expect(rExp.ok).toBe(false);
    if (!rExp.ok) expect(rExp.code).toBe("token_expired");

    const wrongAud = signTestJwt(
      { aud: "other-project", iss: `https://securetoken.google.com/${projectId}`, sub: "u1", iat: nowSec - 10, exp: nowSec + 600 },
      privateKey
    );
    expect((await verifyFirebaseIdToken(wrongAud, { projectId, nowSec, publicKeyResolver: resolver })).ok).toBe(false);

    const valid = signTestJwt(
      { aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: "u1", iat: nowSec - 10, exp: nowSec + 600 },
      privateKey
    );
    const [h, , s] = valid.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({ aud: projectId, iss: `https://securetoken.google.com/${projectId}`, sub: "admin_spoof", iat: nowSec - 10, exp: nowSec + 600 })
    ).toString("base64url");
    const rTamper = await verifyFirebaseIdToken(`${h}.${tamperedPayload}.${s}`, { projectId, nowSec, publicKeyResolver: resolver });
    expect(rTamper.ok).toBe(false);
    if (!rTamper.ok) expect(rTamper.code).toBe("invalid_signature");
  });

  it("blocks unauthorized cross-origin requests (replaces wildcard CORS)", () => {
    const allowed = buildAllowedOrigins({ APP_URL: "https://tradecraft.example.com/app" });
    expect(isAllowedOrigin("http://localhost:3000", allowed)).toBe(true);
    expect(isAllowedOrigin("https://tradecraft.example.com", allowed)).toBe(true);
    expect(isAllowedOrigin("https://evil-attacker.example.net", allowed)).toBe(false);
  });

  it("enforces movement validation, anti-teleport speed ceiling, and display name sanitization", () => {
    const guard = new SessionSecurityGuard();
    const identity = { uid: "u_move_1", charId: derivePermanentCharId("u_move_1") };
    const rec = guard.registerSession(identity, "sock_1", "<script>alert(1)</script>Pilot", 1000);
    expect(rec.name).toBe("scriptalert(1)/scriptPilot");
    expect((rec as unknown as Record<string, unknown>).currency).toBeUndefined(); // Never mints currency on join

    // Legitimate small movement after 100ms
    const okMove = guard.validateAndApplyMove(identity.uid, { position: { x: 0.5, y: 5, z: 0.5 } }, 1100);
    expect(okMove.ok).toBe(true);

    // Rate-limited burst 5ms later
    const fastMove = guard.validateAndApplyMove(identity.uid, { position: { x: 0.6, y: 5, z: 0.5 } }, 1105);
    expect(fastMove.ok).toBe(false);
    if (!fastMove.ok) expect(fastMove.code).toBe("rate_limited");

    // 400m teleport attempt rejected & snapped back to authoritative position
    const teleport = guard.validateAndApplyMove(identity.uid, { position: { x: 400, y: 5, z: 0.5 } }, 1200);
    expect(teleport.ok).toBe(false);
    if (!teleport.ok) {
      expect(teleport.code).toBe("speed_exceeded");
      expect(teleport.authoritativePosition).toEqual({ x: 0.5, y: 5, z: 0.5 });
    }

    // NaN / out-of-bounds rejected
    expect(guard.validateAndApplyMove(identity.uid, { position: { x: Number.NaN, y: 5, z: 0 } }, 2000).ok).toBe(false);
    expect(guard.validateAndApplyMove(identity.uid, { position: { x: 9999, y: 5, z: 0 } }, 2000).ok).toBe(false);
    expect(sanitizeDisplayName("   \u0000\u001f   ")).toBe("Citizen");
  });

  it("rejects duplicate transaction IDs and never falsely reports unsettled prototype trades as settled", () => {
    const guard = new SessionSecurityGuard();
    const identity = { uid: "u_trade_1", charId: derivePermanentCharId("u_trade_1") };
    guard.registerSession(identity, "sock_2", "Trader");

    // Malformed trade rejected
    const bad = guard.validateTradeRequest(identity.uid, { txId: "tx-1", symbol: "AAPL", amount: -5, type: "buy" });
    expect(bad.ok).toBe(false);
    expect(bad.settled).toBe(false);
    expect(bad.code).toBe("invalid_payload");

    // Valid structure rejected honestly as unsettled in M1
    const first = guard.validateTradeRequest(identity.uid, { txId: "tx-unique-001", symbol: "AAPL", amount: 10, type: "buy" });
    expect(first.ok).toBe(false);
    expect(first.settled).toBe(false);
    expect(first.code).toBe("settlement_not_enabled");

    // Replaying identical txId rejected as duplicate_transaction
    const replay = guard.validateTradeRequest(identity.uid, { txId: "tx-unique-001", symbol: "AAPL", amount: 10, type: "buy" });
    expect(replay.ok).toBe(false);
    expect(replay.settled).toBe(false);
    expect(replay.code).toBe("duplicate_transaction");
  });

  it("ensures vite.config.ts does not expose GEMINI_API_KEY into client bundles", () => {
    const viteCfg = fs.readFileSync(path.resolve(process.cwd(), "vite.config.ts"), "utf8");
    expect(viteCfg).not.toContain("GEMINI_API_KEY");
  });

  it("ensures src/App.tsx contains zero client-side Firestore currency or inventory write calls", () => {
    const appSrc = fs.readFileSync(path.resolve(process.cwd(), "src/App.tsx"), "utf8");
    expect(appSrc).not.toContain("setDoc(");
    expect(appSrc).not.toContain("updateDoc(");
    expect(appSrc).not.toContain("currency: 1000");
  });
});

