# Firestore Security Rules Test Report (M1.1-C)

**Developer:** Newport River Company  
**Project:** TerraTrade / Dimensius Unified Civilization Simulation  
**Milestone:** M1.1 — Security and Infrastructure Stabilization  
**Live Emulator Certification Status:** **BLOCKED IN THIS CONTAINER (Java 11+ Runtime Not Installed)**

---

## 1. Production Safety Verification

Per the M1.1 directive:

- **Production `/firestore.rules` was NOT modified.** Its contents remain identical to certified M1 commit `635ca566f6ab63d7a5b787f183066eee30a3e1b9`.
- **No deployment or live connection to production Firebase was performed.**
- Proposed hardened rules were authored exclusively in a separate review artifact: **`firestore.rules.proposed`**.
- The emulator test suite (`tests/firestore-rules.emulator.test.ts`) enforces a hard safety guard requiring `FIRESTORE_EMULATOR_HOST` to match `^(127\.0\.0\.1|localhost):\d+$` before issuing any HTTP request, making accidental execution against production Firebase impossible.

---

## 2. Vulnerability Analysis of Current Production `/firestore.rules` (Unmodified)

Review of the unmodified production `firestore.rules` confirmed two critical authorization flaws that `firestore.rules.proposed` is designed to remediate once authorized and emulator-verified:

1. **Cross-User Profile Enumeration:** `match /users/{userId} { allow read: if isAuthenticated(); }` permits any authenticated user to read any other user's `/users/{userId}` document.
2. **Client-Controlled Financial & Trade Writes:**
   - `/users/{userId}` allows `create` and `update` by the owner with arbitrary `data.currency is number` (plus unrestricted `inventory` and `vitals` fields).
   - `/trades/{tradeId}` allows direct client `create` whenever `request.auth.uid == request.resource.data.userId`.

---

## 3. Proposed Rules Design (`firestore.rules.proposed`)

| Path | Proposed Policy | Security Protection |
| :--- | :--- | :--- |
| `/users/{userId}` (`read`) | `isOwner(userId)` only | Eliminates cross-user enumeration. |
| `/users/{userId}` (`create`) | `isOwner(userId)` + `keys().hasOnly(['uid', 'displayName', 'createdAt', 'updatedAt'])` + explicit denylist for `currency`, `balance`, `microDim`, `inventory`, `vitals`, `role`, `isAdmin`, `permissions` | Prevents client-side currency minting, inventory forgery, and privilege escalation. |
| `/users/{userId}` (`update`) | `isOwner(userId)` + `affectedKeys().hasOnly(['displayName', 'updatedAt'])` + `uid` immutability | Prevents client mutation of any protected economy or role field. |
| `/users/{userId}` (`delete`) | `if false;` | Prevents direct client account/record deletion. |
| `/trades/{tradeId}` (`read`) | `isAuthenticated() && resource.data.userId == request.auth.uid` | Strict owner-only read. |
| `/trades/{tradeId}` (`write`) | `allow create, update, delete: if false;` | All trade records strictly server-authoritative. |
| `/economy/**`, `/ledger/**` | `allow read, write: if false;` | Authoritative server-only financial ledgers. |
| `/worldChunks/{chunkId}` | Authenticated read; `allow write: if false;` | Blocks client world state tampering. |
| `/{document=**}` | `allow read, write: if false;` | Explicit default deny. |

---

## 4. Test Execution Status & Honest Environment Blocker Report

### 4.1 Static Rule Integrity Test — **PASSED** (1/1)
- Executed in `tests/firestore-rules.emulator.test.ts` via `npm test`:
  - Confirmed production `/firestore.rules` remains present and unmodified.
  - Confirmed `/firestore.rules.proposed` exists and enforces owner-only reads, denylisted `currency`/`inventory`/`vitals`, denied client `trades` writes, and explicit default deny.

### 4.2 Live Local Firestore Emulator Tests — **BLOCKED / NOT EXECUTED (3/3 skipped)**
- **Verified Environment Probe:**
  - `firebase --version` → `15.39.0` (`/usr/local/bin/firebase` present).
  - `which java` / `java -version` → `java: not found`.
  - `find /usr /opt -name java` → empty (no JRE/JDK installed anywhere in container).
- **Root Cause:** Firebase Local Emulator Suite's Firestore Emulator requires Java 11+ (`java` executable). Because no JRE/JDK is installed in this container, `firebase emulators:exec --only firestore` cannot start.
- **Certification Statement:** **Live Firestore Emulator rule tests were NOT executed in this container and are NOT certified as passed.** The 3 live emulator test blocks (`unauthenticated denied`, `owner allowed / cross-user denied`, `client writes to currency/inventory/vitals/trades denied`) remain skipped until run on a host with Java 11+ installed.

---

## 5. Exact Reproduction Command for Java-Enabled Verification Host (Hermes / Engineering)

To execute the live local Firestore Emulator suite without touching production Firebase, run on a host with **Java 11+** and Firebase CLI:

```bash
# Create temporary local emulator config pointing solely at firestore.rules.proposed
cat > /tmp/firebase.m11-emulator.json << 'EOF'
{
  "firestore": { "rules": "firestore.rules.proposed" },
  "emulators": { "firestore": { "host": "127.0.0.1", "port": 8085 } }
}
EOF

firebase --config /tmp/firebase.m11-emulator.json \
  emulators:exec --only firestore --project demo-tradecraft-m1-1 \
  "npx vitest run tests/firestore-rules.emulator.test.ts"
```

Do **not** deploy `firestore.rules.proposed` to any production Firebase project until:
1. The live local emulator test suite above passes 4/4 (0 skipped), and
2. Newport River Company grants explicit authorization for production Firestore rules deployment.
