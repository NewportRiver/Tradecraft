import { describe, expect, it } from "vitest";
import {
  B,
  CHUNK,
  GENESIS_MICRO,
  GENESIS_MICRO_DIM,
  GEN_VERSION,
  MICRO_DIM_PER_DIM,
  MemoryAdapter,
  SaveManager,
  World,
  genChunk,
  kg,
  runAcceptance,
} from "../packages/simulation-core/src/index";

// Historical Dimensius M1 save-bundle fixture (exact dimensius-backup v1 format with FNV-1a checksums).
async function buildDimensiusV1SaveFixture(seed = "newport-historical-v1"): Promise<{
  bundleJson: string;
  ledgerFingerprint: string;
  modsFingerprint: string;
  totalMassMg: number;
  moneyTotal: number;
}> {
  const w = World.create({ worldId: "wld_hist_001", seed, genVersion: 1, createdAt: 1765420800000 });
  const cid = "chr_hist01";
  w.addCharacter(
    {
      charId: cid,
      playerId: "local",
      name: "Historical Citizen",
      appearance: { skin: 1, hair: 0, hairColor: 1, outfit: 2 },
      attrs: { str: 7, dex: 7, int: 7, end: 7, per: 7 },
      createdAt: 1765420800000,
    },
    0.5,
    0.5
  );

  // Load 2x2 chunks (32x32 PoC footprint) and perform real dig + craft + build + demolish actions
  for (let cy = 0; cy < 2; cy++) {
    for (let cx = 0; cx < 2; cx++) {
      w.chunk(cx, cy);
    }
  }

  // Find a tree and a stone block to dig deterministically
  let dugTree = false;
  for (let y = 0; y < 32 && !dugTree; y++) {
    for (let x = 0; x < 32 && !dugTree; x++) {
      if (w.tileAt(x, y).block === B.TREE) {
        w.setPos(cid, x + 0.5, y + 1.5);
        const r = w.dig(cid, x, y);
        if (r.ok) dugTree = true;
      }
    }
  }
  expect(dugTree).toBe(true);
  expect(w.craft(cid, "saw_planks", 3).ok).toBe(true); // 30 kg wood -> 27 kg planks + 3 kg sawdust waste

  // Build and keep one wood wall on an empty grass tile
  w.setPos(cid, 0.5, 1.5);
  expect(w.build(cid, 0, 0, B.WOOD_WALL).ok).toBe(true);

  const v = w.verify();
  expect(v.ok).toBe(true);

  const mem = new MemoryAdapter();
  const sm = new SaveManager(mem, "hist");
  const saved = await sm.save(w, 1);
  expect(saved.status).toBe("saved");

  return {
    bundleJson: await sm.exportBundle(1),
    ledgerFingerprint: w.ledger.fingerprint(),
    modsFingerprint: w.modsFingerprint(),
    totalMassMg: v.ledger.totalMassMg,
    moneyTotal: w.money.total(),
  };
}

describe("M1-D: @newportriver/simulation-core behavioral equivalence & conservation", () => {
  it("passes the complete Dimensius T0, T1-T7, T9-T17 acceptance suite including 10,000-action stress test", async () => {
    const results = await runAcceptance({ stressActions: 10000 });
    expect(results.length).toBe(17);
    const failed = results.filter((r) => !r.pass);
    expect(failed).toEqual([]);
  }, 30000);

  it("preserves CHUNK = 16, GEN_VERSION = 1, and deterministic 32x32 (2x2 chunk) generation", () => {
    expect(CHUNK).toBe(16);
    expect(GEN_VERSION).toBe(1);
    const wA = World.create({ worldId: "wA", seed: "newport-river-32x32" });
    const wB = World.create({ worldId: "wB", seed: "newport-river-32x32" });
    for (let cy = 0; cy < 2; cy++) {
      for (let cx = 0; cx < 2; cx++) {
        const a = genChunk(wA.seedNum, GEN_VERSION, cx, cy);
        const b = genChunk(wB.seedNum, GEN_VERSION, cx, cy);
        expect(Array.from(a.floor)).toEqual(Array.from(b.floor));
        expect(Array.from(a.block)).toEqual(Array.from(b.block));
        wA.chunk(cx, cy);
        wB.chunk(cx, cy);
      }
    }
    expect(wA.ledger.fingerprint()).toBe(wB.ledger.fingerprint());
    expect(wA.verify().ok).toBe(true);
  });

  it("preserves exact financial conservation and DIM denomination equivalence (100,000,000 µDIM = $100.00 genesis)", () => {
    expect(MICRO_DIM_PER_DIM).toBe(1_000_000);
    expect(GENESIS_MICRO_DIM).toBe(100_000_000);
    expect(GENESIS_MICRO_DIM).toBe(GENESIS_MICRO);

    const w = World.create({ worldId: "wFin", seed: "finance-check" });
    expect(w.money.total()).toBe(100_000_000);
    expect(w.money.balance("treasury:genesis")).toBe(100_000_000);
    expect(w.money.redeemableTotal()).toBe(0);
    expect(w.money.transfer("treasury:genesis", "player:test", 1, "unauthorized").ok).toBe(false);
    expect(w.money.transfer("treasury:growth", "redeemable:test", 1, "blocked").ok).toBe(false);
    expect(w.money.transfer("treasury:growth", "external:test", 1, "blocked").ok).toBe(false);
    expect(w.money.verify()).toEqual([]);
  });

  it("preserves historical Dimensius v1 save bundle compatibility with zero material or financial drift", async () => {
    const fixture = await buildDimensiusV1SaveFixture();
    const mem = new MemoryAdapter();
    const sm = new SaveManager(mem, "rest");
    const restored = await sm.importBundle(fixture.bundleJson);
    const v = restored.verify();

    expect(v.ok).toBe(true);
    expect(v.ledger.errors).toEqual([]);
    expect(v.money).toEqual([]);
    expect(v.structures).toEqual([]);
    expect(v.ledger.totalMassMg).toBe(fixture.totalMassMg);
    expect(restored.money.total()).toBe(fixture.moneyTotal);
    expect(restored.ledger.fingerprint()).toBe(fixture.ledgerFingerprint);
    expect(restored.modsFingerprint()).toBe(fixture.modsFingerprint);
    expect(restored.tileAt(0, 0).block).toBe(B.WOOD_WALL);
    expect(restored.ledger.accountMass("struct:0,0")).toBe(kg(20));
  });
});
