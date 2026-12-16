// M1.1-C Proposed Firestore Rules Verification Suite
// SAFETY INVARIANT:
// - Emulator tests ONLY execute when FIRESTORE_EMULATOR_HOST is explicitly set to a local host
//   (127.0.0.1 or localhost). They NEVER connect to production Firebase projects.
// - If FIRESTORE_EMULATOR_HOST is unset (e.g., container lacks Java 11+ JRE required by Firebase
//   Firestore Emulator), live emulator tests are explicitly skipped and reported honestly as blocked.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST;
const IS_SAFE_LOCAL_EMULATOR =
  typeof EMULATOR_HOST === "string" &&
  /^(127\.0\.0\.1|localhost):\d+$/.test(EMULATOR_HOST.trim());

describe("M1.1-C: Proposed Firestore Rules Static Integrity Checks (Non-Emulator)", () => {
  it("keeps production firestore.rules untouched and defines hardened firestore.rules.proposed separately", () => {
    const prodPath = path.resolve(process.cwd(), "firestore.rules");
    const proposedPath = path.resolve(process.cwd(), "firestore.rules.proposed");
    expect(fs.existsSync(prodPath)).toBe(true);
    expect(fs.existsSync(proposedPath)).toBe(true);

    const proposed = fs.readFileSync(proposedPath, "utf8");
    // Must restrict user reads strictly to owner
    expect(proposed).toContain("allow read: if isOwner(userId);");
    // Must deny client writes to currency, inventory, vitals
    expect(proposed).toContain("'currency'");
    expect(proposed).toContain("'inventory'");
    expect(proposed).toContain("'vitals'");
    // Must deny client trade creation/mutation
    expect(proposed).toContain("allow create, update, delete: if false;");
    // Must include explicit default deny
    expect(proposed).toContain("match /{document=**}");
  });
});

/**
 * Live Firestore Emulator Security Rule Suite.
 * To run on a host with Java 11+ and Firebase CLI:
 *   firebase emulators:exec --only firestore --project demo-tradecraft-m1-1 "npx vitest run tests/firestore-rules.emulator.test.ts"
 */
describe.skipIf(!IS_SAFE_LOCAL_EMULATOR)(
  "M1.1-C: Live Local Firestore Emulator Security Rule Tests (Requires Java 11+ & FIRESTORE_EMULATOR_HOST)",
  () => {
    const emulatorBase = `http://${EMULATOR_HOST}`;
    const projectId = "demo-tradecraft-m1-1";
    const docsBase = `${emulatorBase}/v1/projects/${projectId}/databases/(default)/documents`;

    function makeEmulatorAuthHeader(uid: string): Record<string, string> {
      // Unsigned JWT accepted strictly by local Firebase Firestore Emulator (never accepted by production).
      const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
      const payload = Buffer.from(
        JSON.stringify({
          iss: `https://securetoken.google.com/${projectId}`,
          aud: projectId,
          sub: uid,
          user_id: uid,
          iat: Math.floor(Date.now() / 1000) - 10,
          exp: Math.floor(Date.now() / 1000) + 3600,
        })
      ).toString("base64url");
      return {
        Authorization: `Bearer ${header}.${payload}.`,
        "Content-Type": "application/json",
      };
    }

    it("1. Denies unauthenticated reads and writes", async () => {
      const readRes = await fetch(`${docsBase}/users/alice`);
      expect(readRes.status).toBe(403);
      const writeRes = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields: { uid: { stringValue: "alice" }, displayName: { stringValue: "Alice" } } }),
      });
      expect(writeRes.status).toBe(403);
    });

    it("2-3. Allows owner safe profile create/read and denies cross-user read/write", async () => {
      const createRes = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("alice"),
        body: JSON.stringify({
          fields: {
            uid: { stringValue: "alice" },
            displayName: { stringValue: "Alice" },
          },
        }),
      });
      expect(createRes.status).toBe(200);

      // Owner can read own profile
      const ownerRead = await fetch(`${docsBase}/users/alice`, {
        headers: makeEmulatorAuthHeader("alice"),
      });
      expect(ownerRead.status).toBe(200);

      // Bob cannot read Alice's profile
      const crossRead = await fetch(`${docsBase}/users/alice`, {
        headers: makeEmulatorAuthHeader("bob"),
      });
      expect(crossRead.status).toBe(403);

      // Bob cannot modify Alice's profile
      const crossWrite = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("bob"),
        body: JSON.stringify({
          fields: {
            uid: { stringValue: "alice" },
            displayName: { stringValue: "Hacked" },
          },
        }),
      });
      expect(crossWrite.status).toBe(403);
    });

    it("4-6. Denies client writes to currency, inventory, vitals, and trades", async () => {
      const currencyWrite = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("alice"),
        body: JSON.stringify({
          fields: {
            uid: { stringValue: "alice" },
            displayName: { stringValue: "Alice" },
            currency: { integerValue: "999999" },
          },
        }),
      });
      expect(currencyWrite.status).toBe(403);

      const inventoryWrite = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("alice"),
        body: JSON.stringify({
          fields: {
            uid: { stringValue: "alice" },
            displayName: { stringValue: "Alice" },
            inventory: { arrayValue: { values: [] } },
          },
        }),
      });
      expect(inventoryWrite.status).toBe(403);

      const vitalsWrite = await fetch(`${docsBase}/users/alice`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("alice"),
        body: JSON.stringify({
          fields: {
            uid: { stringValue: "alice" },
            displayName: { stringValue: "Alice" },
            vitals: { mapValue: { fields: { health: { integerValue: "999" } } } },
          },
        }),
      });
      expect(vitalsWrite.status).toBe(403);

      const tradeWrite = await fetch(`${docsBase}/trades/trade_001`, {
        method: "PATCH",
        headers: makeEmulatorAuthHeader("alice"),
        body: JSON.stringify({
          fields: {
            userId: { stringValue: "alice" },
            amount: { integerValue: "500" },
          },
        }),
      });
      expect(tradeWrite.status).toBe(403);
    });
  }
);
