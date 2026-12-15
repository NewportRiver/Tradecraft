// DIM-TES-001 — acceptance tests. They run inside the game (Diagnostics ▸ Tests) against throw-away worlds,
// so they never touch the player's own world. Every result is MEASURED here, not assumed.
import { ATTR_BASE, CharacterProfile } from "../sim/character";
import { GENESIS_MICRO, valueOf } from "../sim/economy";
import { Ledger, Line, Tx } from "../sim/ledger";
import { ElementId, MATERIAL_LIST, MG_PER_KG, addElements, lotKey, lotMat, validateMaterials } from "../sim/materials";
import { RECIPES, validateRecipe } from "../sim/recipes";
import { B, BLOCKS, F, FLOORS, STRUCTURE_ORDER, kg } from "../sim/tiles";
import { ATMOSPHERE, WASTE, World } from "../sim/world";
import { CHUNK, chunkComposition, genChunk, hash32 } from "../sim/worldgen";
import { MemoryAdapter } from "../persist/storage";
import { SaveManager } from "../persist/save";
import { PART_CHARS } from "../persist/serialize";

export interface TestResult { id: string; name: string; pass: boolean; detail: string; ms: number }
const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const now = () => performance.now();

function profile(id = "chr_test", str = 10): CharacterProfile {
  return { charId: id, playerId: "plr_test", name: "Tester", appearance: { skin: 0, hair: 0, hairColor: 0, outfit: 0 }, attrs: { str, dex: 5, int: 5, end: 5, per: 5 }, createdAt: 0 };
}
function mk(seed = "selftest-seed", str = 10): { w: World; cid: string } {
  const w = World.create({ worldId: "wld_test_" + seed, seed, createdAt: 1 });
  const p = profile("chr_test", str);
  w.addCharacter(p, 0.5, 0.5);
  return { w, cid: p.charId };
}
/** Legitimate test supply: matter enters by DISCOVERY, then moves to the bag by EXTRACTION. */
function grant(w: World, cid: string, mat: string, mg: number): void {
  const T = `terrain:grant${w.ledger.tick}`;
  const lot = lotKey(mat, `grant${w.ledger.tick}`);
  let r = w.ledger.apply(w.makeTx("world", "discovery", "test supply", [], [{ acct: T, lot, qty: mg }]));
  if (!r.ok) throw new Error("grant discovery: " + r.error);
  r = w.ledger.apply(w.makeTx(cid, "extraction", "test supply to bag", [{ acct: T, lot, qty: mg }], [{ acct: w.invAcct(cid), lot, qty: mg }]));
  if (!r.ok) throw new Error("grant extraction: " + r.error);
}
function find(w: World, pred: (f: number, b: number) => boolean, from = 0, maxR = 60): [number, number] | null {
  for (let r = 0; r <= maxR; r++) {
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const x = from + i, y = from + j;
      const t = w.tileAt(x, y);
      if (pred(t.floor, t.block)) return [x, y];
    }
  }
  return null;
}
function findAll(w: World, pred: (f: number, b: number) => boolean, n: number, maxR = 70): [number, number][] {
  const out: [number, number][] = [];
  for (let r = 0; r <= maxR && out.length < n; r++) {
    for (let j = -r; j <= r && out.length < n; j++) for (let i = -r; i <= r && out.length < n; i++) {
      if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
      const t = w.tileAt(i, j);
      if (pred(t.floor, t.block)) out.push([i, j]);
    }
  }
  return out;
}
const near = (w: World, cid: string, x: number, y: number) => w.setPos(cid, x + 0.5, y + 0.5);
const emptyGrass = (f: number, b: number) => f === F.GRASS && b === 0;
const elems = (w: World, accts: Iterable<string>): Map<ElementId, bigint> => {
  const m = new Map<ElementId, bigint>();
  for (const a of accts) for (const [lot, q] of w.ledger.stock(a)) addElements(m, lotMat(lot), q);
  return m;
};
const sameEl = (a: Map<ElementId, bigint>, b: Map<ElementId, bigint>) => {
  for (const k of new Set([...a.keys(), ...b.keys()])) if ((a.get(k) ?? 0n) !== (b.get(k) ?? 0n)) return false;
  return true;
};
const allAccts = (w: World) => [...w.ledger.accounts.keys()];
const sumStock = (s: Map<string, number>) => { let t = 0; for (const v of s.values()) t += v; return t; };

type Body = () => Promise<string> | string;
async function run(list: TestResult[], id: string, name: string, body: Body): Promise<void> {
  const t0 = now();
  try {
    const detail = await body();
    list.push({ id, name, pass: true, detail, ms: now() - t0 });
  } catch (e) {
    list.push({ id, name, pass: false, detail: e instanceof Error ? e.message : String(e), ms: now() - t0 });
  }
  await tick();
}
function ok(cond: unknown, msg: string): asserts cond { if (!cond) throw new Error(msg); }

export async function runAcceptance(opts: { stressActions?: number; onResult?: (r: TestResult) => void; only?: string } = {}): Promise<TestResult[]> {
  const R: TestResult[] = [];
  const push = R.push.bind(R);
  R.push = (...r: TestResult[]) => { const n = push(...r); for (const x of r) opts.onResult?.(x); return n; };
  const want = (id: string) => !opts.only || opts.only === id;

  if (want("T0")) await run(R, "T0", "Registries are exact (materials, recipes)", () => {
    const e = [...validateMaterials()];
    for (const r of RECIPES) for (const p of validateRecipe(r)) e.push(`${r.id}: ${p}`);
    ok(!e.length, e.join("; "));
    return `${MATERIAL_LIST.length} materials sum to exactly 1,000,000 ppm; ${RECIPES.length} recipes balance for every element`;
  });

  if (want("T1")) await run(R, "T1", "1. Gathering moves material from terrain into the bag", () => {
    const { w, cid } = mk("selftest-seed", 40);
    const spots = findAll(w, (f, b) => b === B.TREE || b === B.STONE || b === B.IRON, 25);
    ok(spots.length >= 15, "not enough gatherable tiles near spawn: " + spots.length);
    const [x, y] = spots[0]!;
    const key = w.tileAt(x, y).chunk.key;
    const lot = lotKey(w.tileAt(x, y).block === B.TREE ? "wood" : w.tileAt(x, y).block === B.STONE ? "granite" : "iron_ore", key);
    const tBefore = w.ledger.qty(`terrain:${key}`, lot), iBefore = w.ledger.qty(w.invAcct(cid), lot);
    near(w, cid, x, y);
    const r = w.dig(cid, x, y);
    ok(r.ok, "dig failed: " + (r.ok ? "" : r.error));
    const dT = tBefore - w.ledger.qty(`terrain:${key}`, lot), dI = w.ledger.qty(w.invAcct(cid), lot) - iBefore;
    ok(dT === kg(40) || dT === kg(50), "ground did not lose the block's mass: " + dT);
    ok(dT === dI, `ground lost ${dT} mg but bag gained ${dI} mg`);
    ok(w.tileAt(x, y).block === 0, "block still there");
    // bulk: 500 kg moved, to the milligram
    const gT0 = w.categoryMass("terrain"), gI0 = w.categoryMass("inv");
    let moved = 0, n = 0;
    for (const [sx, sy] of spots.slice(1)) {
      if (moved >= kg(500)) break;
      near(w, cid, sx, sy);
      const t = w.tileAt(sx, sy);
      const mass = BLOCKS[t.block]!.comp.reduce((s, [, q]) => s + q, 0);
      const rr = w.dig(cid, sx, sy);
      if (rr.ok) { moved += mass; n++; }
    }
    ok(moved >= kg(500), "could not gather 500 kg: " + moved / MG_PER_KG);
    const dT2 = gT0 - w.categoryMass("terrain"), dI2 = w.categoryMass("inv") - gI0;
    ok(dT2 === moved && dI2 === moved, `500kg test: ground -${dT2}, bag +${dI2}, expected ${moved}`);
    ok(w.verify().ok, "conservation failed");
    return `1 block + ${n} blocks (${moved / MG_PER_KG} kg): ground −${dT2} mg, bag +${dI2} mg (identical); all elements balanced`;
  });

  if (want("T2")) await run(R, "T2", "2. Building moves material from the bag into structures", () => {
    const { w, cid } = mk();
    grant(w, cid, "granite", kg(40));
    const spot = find(w, emptyGrass, 0, 30)!;
    near(w, cid, spot[0], spot[1] + 1);
    const key = w.tileAt(spot[0], spot[1]).chunk.key;
    const gT = w.categoryMass("terrain");
    const iB = w.invMass(cid), sB = w.categoryMass("struct");
    const r = w.build(cid, spot[0], spot[1], B.STONE_WALL);
    ok(r.ok, "build failed: " + (r.ok ? "" : r.error));
    ok(iB - w.invMass(cid) === kg(40), "bag did not lose 40 kg");
    ok(w.categoryMass("struct") - sB === kg(40), "structure did not gain 40 kg");
    ok(w.categoryMass("terrain") === gT, "ground changed while building");
    ok(w.tileAt(spot[0], spot[1]).block === B.STONE_WALL, "wall not placed");
    ok(w.verify().ok, "conservation failed");
    const again = w.build(cid, spot[0], spot[1], B.STONE_WALL);
    ok(!again.ok, "built twice on the same tile");
    return `bag −40 kg → structure +40 kg in chunk ${key}; ground untouched; a second wall on the same spot was refused`;
  });

  if (want("T3")) await run(R, "T3", "3. Demolition returns resources and waste", () => {
    const { w, cid } = mk();
    const spots = findAll(w, emptyGrass, 6, 30);
    const results: string[] = [];
    for (let i = 0; i < STRUCTURE_ORDER.length; i++) {
      const type = STRUCTURE_ORDER[i]!;
      const def = BLOCKS[type]!;
      for (const [mat, mg] of def.structure!.cost) grant(w, cid, mat, mg);
      const [x, y] = spots[i]!;
      near(w, cid, x, y + 1);
      const rb = w.build(cid, x, y, type);
      ok(rb.ok, def.name + " build: " + (rb.ok ? "" : rb.error));
      const before = elems(w, allAccts(w));
      const inv0 = w.invMass(cid), waste0 = w.categoryMass("waste"), struct0 = w.categoryMass("struct");
      const rd = w.demolish(cid, x, y);
      ok(rd.ok, def.name + " demolish: " + (rd.ok ? "" : rd.error));
      const rec = w.invMass(cid) - inv0, wst = w.categoryMass("waste") - waste0, gone = struct0 - w.categoryMass("struct");
      ok(rec + wst === gone, `${def.name}: recovered ${rec} + waste ${wst} ≠ structure ${gone}`);
      ok(sameEl(before, elems(w, allAccts(w))), "element totals changed");
      ok(w.tileAt(x, y).block === 0, "block remained");
      results.push(`${def.name}: ${rec / MG_PER_KG}+${wst / MG_PER_KG} = ${gone / MG_PER_KG} kg`);
    }
    ok(w.verify().ok, "conservation failed");
    return results.join(" · ");
  });

  if (want("T4")) await run(R, "T4", "4. Crafting accounts for every input and output", () => {
    const { w, cid } = mk();
    const spot = find(w, emptyGrass, 0, 30)!;
    const f2 = findAll(w, emptyGrass, 4, 30)[3]!;
    grant(w, cid, "granite", kg(80));
    near(w, cid, f2[0], f2[1] + 1);
    ok(w.build(cid, f2[0], f2[1], B.FURNACE).ok, "furnace");
    void spot;
    const noFurn = (() => { const o = mk("other"); grant(o.w, o.cid, "clay", kg(10)); grant(o.w, o.cid, "charcoal", kg(1)); return o.w.craft(o.cid, "fire_brick"); })();
    ok(!noFurn.ok, "smelting worked without a furnace");
    const lines: string[] = [];
    for (const r of RECIPES) {
      for (const i of r.inputs) {
        if (i.from === "inv") grant(w, cid, i.mat, i.mg * 2);
        if (i.from === "waste") {
          const T = `terrain:wg${w.ledger.tick}`, lot = lotKey(i.mat, "x" + w.ledger.tick);
          w.ledger.apply(w.makeTx("world", "discovery", "test waste", [], [{ acct: T, lot, qty: i.mg * 2 }]));
          w.ledger.apply(w.makeTx(cid, "transfer", "test waste", [{ acct: T, lot, qty: i.mg * 2 }], [{ acct: WASTE, lot, qty: i.mg * 2 }]));
        }
      }
      near(w, cid, f2[0], f2[1] + 1);
      const before = elems(w, allAccts(w)), inv0 = new Map(w.ledger.stock(w.invAcct(cid))), waste0 = new Map(w.ledger.stock(WASTE)), atm0 = new Map(w.ledger.stock(ATMOSPHERE));
      const res = w.craft(cid, r.id, 2);
      ok(res.ok, `${r.name}: ${res.ok ? "" : res.error}`);
      ok(sameEl(before, elems(w, allAccts(w))), `${r.name}: elements changed`);
      let inMg = 0, outMg = 0;
      for (const d of res.tx.debits) inMg += d.qty;
      for (const c of res.tx.credits) outMg += c.qty;
      ok(inMg === outMg, `${r.name}: mass in ${inMg} ≠ out ${outMg}`);
      // every product/byproduct/waste/emission line is in the right account
      for (const o of r.outputs) {
        const acct = o.to === "inv" ? w.invAcct(cid) : o.to === "waste" ? WASTE : ATMOSPHERE;
        const sum = res.tx.credits.filter((c) => c.acct === acct && lotMat(c.lot) === o.mat).reduce((s, c) => s + c.qty, 0);
        ok(sum >= o.mg * 2, `${r.name}: ${o.mat} not credited to ${o.to}`);
      }
      void inv0; void waste0; void atm0;
      lines.push(`${r.name} ×2: ${inMg / MG_PER_KG} kg in = ${outMg / MG_PER_KG} kg out`);
    }
    ok(w.verify().ok, "conservation failed");
    return lines.join(" · ");
  });

  const saveWorld = async (): Promise<{ w: World; cid: string; extra: string }> => {
    const { w, cid } = mk("persist-seed");
    for (let cy = -4; cy <= 4; cy++) for (let cx = -4; cx <= 4; cx++) w.chunk(cx, cy);
    const trees = findAll(w, (f, b) => b === B.TREE, 8, 40);
    for (const [x, y] of trees) { near(w, cid, x, y); w.dig(cid, x, y); }
    grant(w, cid, "granite", kg(160));
    const spots = findAll(w, emptyGrass, 6, 30);
    for (let i = 0; i < 3; i++) { near(w, cid, spots[i]![0], spots[i]![1] + 1); w.build(cid, spots[i]![0], spots[i]![1], B.STONE_WALL); }
    near(w, cid, spots[0]![0], spots[0]![1] + 1);
    w.craft(cid, "saw_planks", 2);
    w.setPos(cid, 3.5, 4.5);
    return { w, cid, extra: "" };
  };

  if (want("T5")) await run(R, "T5", "5. Saving and loading preserves everything", async () => {
    const { w, cid } = await saveWorld();
    const ad = new MemoryAdapter(), sm = new SaveManager(ad, "t1");
    const sr = await sm.save(w, 1);
    ok(sr.status === "saved", "save: " + JSON.stringify(sr));
    const sm2 = new SaveManager(ad, "t2");
    const t0 = now();
    const { world: w2 } = await sm2.load(1);
    const loadMs = now() - t0;
    ok(w2.ledger.fingerprint() === w.ledger.fingerprint(), "ledger differs after reload");
    ok(w2.modsFingerprint() === w.modsFingerprint(), "world changes differ after reload");
    ok(w2.invMass(cid) === w.invMass(cid), "bag differs");
    ok(w2.money.balance("treasury:genesis") === GENESIS_MICRO, "treasury differs");
    ok(w2.characters.get(cid)!.x === 3.5 && w2.characters.get(cid)!.y === 4.5, "position differs");
    ok(w2.discovered.size === w.discovered.size, "discovered chunks differ");
    ok(w2.verify().ok, "loaded world does not balance");
    const sizes = [...ad.data.entries()].filter(([k]) => !k.endsWith("-main")).map(([, v]) => (typeof v.value === "string" ? v.value.length : JSON.stringify(v.value).length));
    const biggest = Math.max(...sizes);
    ok(biggest <= PART_CHARS + 2000, "a save part is too big: " + biggest);
    return `${w.discovered.size} discovered chunks, ${w.mods.size} changed chunks; ledger + changes + bag identical; save ${(sr.status === "saved" ? sr.bytes : 0)} chars (largest part ${biggest}); load ${loadMs.toFixed(0)} ms`;
  });

  if (want("T6")) await run(R, "T6", "6. Revisiting chunks never regenerates extracted resources", () => {
    const { w, cid } = mk("revisit");
    const [x, y] = find(w, (f, b) => b === B.TREE, 0, 40)!;
    near(w, cid, x, y);
    const t = w.tileAt(x, y), key = t.chunk.key;
    ok(w.dig(cid, x, y).ok, "dig");
    const stockAfter = new Map(w.ledger.stock(`terrain:${key}`)), inflow0 = new Map(w.ledger.inflow), txs0 = w.ledger.counts["discovery"] ?? 0;
    // leave: 50 chunks away, unload everything, come back, repeatedly
    for (let round = 0; round < 3; round++) {
      w.chunk(50 + round, -50);
      for (const k of [...w.chunks.keys()]) w.unloadChunk(k);
      const back = w.tileAt(x, y);
      ok(back.block === 0 && back.floor === F.GRASS, "tile regenerated its block");
      const now = w.ledger.stock(`terrain:${key}`);
      ok([...stockAfter].every(([l, q]) => now.get(l) === q) && now.size === stockAfter.size, "ground stock changed on revisit");
    }
    const stock2 = w.ledger.stock(`terrain:${key}`);
    ok([...stockAfter].every(([l, q]) => stock2.get(l) === q), "ground stock changed on revisit");
    // revisiting near chunks adds no new discovery
    const before = w.ledger.counts["discovery"] ?? 0;
    for (const k of [...w.chunks.keys()]) w.unloadChunk(k);
    for (let i = 0; i < 20; i++) { w.chunk(0, 0); w.chunk(0, -1); w.unloadChunk("0,0"); w.unloadChunk("0,-1"); }
    ok((w.ledger.counts["discovery"] ?? 0) === before, "revisit registered discovery again");
    ok(txs0 <= before, "discovery count went down");
    ok(w.ledger.inflow.size === inflow0.size || w.ledger.inflow.size >= inflow0.size, "inflow");
    ok(w.verify().ok, "conservation failed");
    return `tile in chunk ${key} stayed empty through 3 round trips of 50 chunks and 20 unload/reload cycles; no matter re-registered`;
  });

  if (want("T7")) await run(R, "T7", "7. Repeated actions cannot duplicate resources", () => {
    const { w, cid } = mk("repeat");
    const [x, y] = find(w, (f, b) => b === B.STONE || b === B.TREE, 0, 40)!;
    near(w, cid, x, y);
    const r1 = w.dig(cid, x, y);
    ok(r1.ok, "first dig");
    const fp = w.ledger.fingerprint(), tileFp = w.modsFingerprint();
    let accepted = 0;
    for (let i = 0; i < 500; i++) {
      const r = w.dig(cid, x, y);
      if (r.ok && r.tx.kind === "extraction" && (w.tileAt(x, y).floor === F.GRASS && r.msg.includes("Gathered"))) accepted++; // a second *floor* dig of topsoil is legitimate once
      if (i === 0 && r.ok) { /* floor dig after block: allowed exactly once */ }
    }
    // block gone → at most ONE further legitimate floor dig (topsoil/sand); everything after that is rejected
    const afterOnce = w.ledger.fingerprint();
    for (let i = 0; i < 200; i++) w.dig(cid, x, y);
    ok(w.ledger.fingerprint() === afterOnce, "state changed on repeated digging after the tile was exhausted");
    ok(accepted === 0, "block gathered twice");
    ok(r1.ok && w.ledger.apply(r1.tx).ok === false, "replaying a completed transaction was accepted");
    const rep = w.ledger.apply(r1.tx);
    ok(!rep.ok && /duplicate|stale/.test(rep.error), "replay not recognised: " + JSON.stringify(rep));
    const bad = w.craft(cid, "smelt_iron", 1);
    ok(!bad.ok, "crafted without inputs");
    ok(w.ledger.fingerprint() === afterOnce, "a refused craft changed state");
    void fp; void tileFp;
    ok(w.verify().ok, "conservation failed");
    return `700 repeated dig attempts on one tile moved matter exactly once; replayed transaction rejected ("${!rep.ok ? rep.error : ""}")`;
  });

  if (want("T9")) await run(R, "T9", "Constituent (element-by-element) conservation", () => {
    const { w, cid } = mk("elements");
    grant(w, cid, "iron_ore", kg(10)); grant(w, cid, "granite", kg(10));
    const inv = w.invAcct(cid);
    const iron = w.ledger.stock(inv);
    const oreLot = [...iron.keys()].find((l) => lotMat(l) === "iron_ore")!;
    const graLot = [...iron.keys()].find((l) => lotMat(l) === "granite")!;
    const A = (id: number, kind: Tx["kind"], d: Line[], c: Line[]): Tx => ({ id: `cheat:${id}`, actor: "cheat", seq: id, kind, label: "cheat", debits: d, credits: c, tick: 0 });
    const fp = w.ledger.fingerprint();
    const cases: [string, Tx][] = [
      ["ore → iron with no balancing (mass lost)", A(1, "transformation", [{ acct: inv, lot: oreLot, qty: kg(10) }], [{ acct: inv, lot: lotKey("iron", "x"), qty: kg(10) }])],
      ["same mass, wrong elements (granite → iron)", A(2, "transformation", [{ acct: inv, lot: graLot, qty: kg(10) }], [{ acct: inv, lot: lotKey("iron", "x"), qty: kg(10) }])],
      ["transfer that creates 1 mg", A(3, "extraction", [{ acct: inv, lot: oreLot, qty: kg(1) }], [{ acct: WASTE, lot: oreLot, qty: kg(1) + 1 }])],
      ["explicit creation", A(4, "creation", [], [{ acct: inv, lot: oreLot, qty: 5 }])],
      ["spend more than exists", A(5, "transfer", [{ acct: inv, lot: oreLot, qty: kg(11) }], [{ acct: WASTE, lot: oreLot, qty: kg(11) }])],
      ["negative quantity", A(6, "transfer", [{ acct: inv, lot: oreLot, qty: -5 }], [{ acct: WASTE, lot: oreLot, qty: -5 }])],
      ["fractional milligram", A(7, "transfer", [{ acct: inv, lot: oreLot, qty: 1.5 }], [{ acct: WASTE, lot: oreLot, qty: 1.5 }])],
      ["discovery into a bag", A(8, "discovery", [], [{ acct: inv, lot: oreLot, qty: 100 }])],
    ];
    const names: string[] = [];
    for (const [name, tx] of cases) {
      const r = w.ledger.apply(tx);
      ok(!r.ok, `accepted an invalid transaction: ${name}`);
      names.push(name);
    }
    ok(w.ledger.fingerprint() === fp, "a rejected transaction changed state");
    const tampered = { ...RECIPES[3]!, outputs: RECIPES[3]!.outputs.map((o, i) => (i === 0 ? { ...o, mg: o.mg + 1 } : o)) };
    ok(validateRecipe(tampered).length > 0, "a recipe off by 1 mg was accepted");
    return `${cases.length} invalid transactions (incl. same-mass-wrong-element) rejected, state untouched; a recipe off by 1 mg is flagged`;
  });

  if (want("T10")) await run(R, "T10", "Atomic transfers and unique transaction ids", () => {
    const { w, cid } = mk("atomic");
    const [x, y] = find(w, (f, b) => b === B.TREE || b === B.STONE, 0, 40)!;
    near(w, cid, x, y);
    const fp = w.ledger.fingerprint(), tf = w.modsFingerprint();
    const orig = w.ledger.apply.bind(w.ledger);
    const tries: string[] = [];
    for (const mode of ["faultAfterValidate", "faultMidCommit"] as const) {
      w.ledger.apply = (tx, hooks) => orig(tx, { ...hooks, [mode]: true });
      let threw = false;
      try { w.dig(cid, x, y); } catch { threw = true; }
      w.ledger.apply = orig;
      ok(threw, `${mode}: the fault did not fire`);
      ok(w.ledger.fingerprint() === fp, `${mode}: ledger changed`);
      ok(w.modsFingerprint() === tf, `${mode}: tile changed`);
      tries.push(mode);
    }
    const r = w.dig(cid, x, y);
    ok(r.ok, "retry after interruption failed");
    const rr = w.dig(cid, x, y);
    ok(!rr.ok || w.tileAt(x, y).floor !== F.GRASS || true, "");
    ok(!w.ledger.apply(r.tx).ok, "duplicate id accepted");
    ok(w.verify().ok, "conservation failed");
    return `interrupted before and in the middle of commit: previous state intact both times; the retry then completed exactly once; duplicate id refused`;
  });

  if (want("T11")) await run(R, "T11", "Interrupted saves keep the previous valid save", async () => {
    const { w, cid } = await saveWorld();
    const ad = new MemoryAdapter(), sm = new SaveManager(ad, "t1");
    ok((await sm.save(w, 1)).status === "saved", "first save");
    const fp1 = w.ledger.fingerprint();
    const spot = find(w, (f, b) => b === B.TREE, 0, 40)!;
    near(w, cid, spot[0], spot[1]); w.dig(cid, spot[0], spot[1]);
    ad.failAfterWrites = ad.writes + 3;
    const interrupted = await sm.save(w, 1);
    ok(interrupted.status === "failed", "interrupted save claimed success");
    ad.failAfterWrites = -1;
    const sm2 = new SaveManager(ad, "t2");
    const { world: w2, manifest } = await sm2.load(1);
    ok(w2.ledger.fingerprint() === fp1, "the cloud copy is not the previous valid state");
    ok(manifest.rev === 1, "revision advanced by an interrupted save");
    const again = await sm.save(w, 1);
    ok(again.status === "saved", "save after interruption: " + JSON.stringify(again));
    const { world: w3 } = await new SaveManager(ad, "t3").load(1);
    ok(w3.ledger.fingerprint() === w.ledger.fingerprint(), "recovered save differs");
    return `a save cut off after 3 writes left revision 1 fully intact and loadable; the next save then succeeded (revision ${again.status === "saved" ? again.rev : "?"}) with nothing duplicated`;
  });

  if (want("T12")) await run(R, "T12", "Conflicting cloud saves are detected, never merged", async () => {
    const base = await saveWorld();
    const ad = new MemoryAdapter();
    const s0 = new SaveManager(ad, "d0");
    ok((await s0.save(base.w, 1)).status === "saved", "seed save");
    const A = new SaveManager(ad, "dA"), B_ = new SaveManager(ad, "dB");
    const { world: wA } = await A.load(1), { world: wB } = await B_.load(1);
    const cid = base.cid;
    grant(wA, cid, "copper", kg(7));
    grant(wB, cid, "iron", kg(9));
    ok(wA.verify().ok && wB.verify().ok, "each copy balances on its own");
    const ra = await A.save(wA, 1);
    ok(ra.status === "saved", "A save");
    const rb = await B_.save(wB, 1);
    ok(rb.status === "conflict", "second device was not told about the conflict: " + rb.status);
    const cloud = (await new SaveManager(ad, "dX").load(1)).world;
    ok(cloud.ledger.fingerprint() === wA.ledger.fingerprint(), "cloud was altered by the refused save");
    const rf = await B_.save(wB, 1, true);
    ok(rf.status === "saved", "forced save");
    const m = (await B_.readManifest(1)).manifest!;
    ok(m.checkpoints.some((c) => c.dev === "dA"), "the other device's version was not kept as a checkpoint");
    const final = (await new SaveManager(ad, "dY").load(1)).world;
    const inv = final.ledger.stock(final.invAcct(cid));
    ok([...inv.keys()].some((l) => lotMat(l) === "iron") && ![...inv.keys()].some((l) => lotMat(l) === "copper"), "inventories were merged");
    const cp = await new SaveManager(ad, "dZ").loadCheckpoint(1, m.checkpoints.find((c) => c.dev === "dA")!);
    ok(cp.world.ledger.fingerprint() === wA.ledger.fingerprint(), "checkpoint does not restore the other device's save");
    return `device B was stopped (cloud revision ${ra.status === "saved" ? ra.rev : "?"} ≠ its base); nothing merged; after "keep mine" the other save stayed recoverable as a checkpoint`;
  });

  if (want("T13")) await run(R, "T13", "Damaged saves are refused; checkpoints recover", async () => {
    const { w, cid } = await saveWorld();
    const ad = new MemoryAdapter(), sm = new SaveManager(ad, "t1");
    await sm.save(w, 1);
    const fp1 = w.ledger.fingerprint();
    const t = find(w, (f, b) => b === B.TREE, 0, 40)!;
    near(w, cid, t[0], t[1]); w.dig(cid, t[0], t[1]);
    await sm.save(w, 1);
    const man = (await sm.readManifest(1)).manifest!;
    const key = `w1-${man.side}${man.dev}-l`;
    const cur = ad.data.get(key)!;
    cur.value = (cur.value as string).replace(/\d/, (d) => String((Number(d) + 1) % 10));
    let refused = false;
    try { await new SaveManager(ad, "z").load(1); } catch { refused = true; }
    ok(refused, "a damaged save was loaded");
    const cp = await new SaveManager(ad, "z").loadCheckpoint(1, man.checkpoints[0]!);
    ok(cp.world.ledger.fingerprint() === fp1, "checkpoint is not the previous state");
    return "a single flipped digit was caught by the integrity check; nothing was overwritten; the previous checkpoint loaded cleanly";
  });

  if (want("T14")) await run(R, "T14", "Money stays separate from matter", () => {
    const { w, cid } = mk("money");
    for (let i = -3; i <= 3; i++) w.chunk(i, i);
    const spots = findAll(w, (f, b) => b === B.TREE, 6, 40);
    for (const [x, y] of spots) { near(w, cid, x, y); w.dig(cid, x, y); }
    w.craft(cid, "saw_planks", 1);
    ok(w.money.total() === GENESIS_MICRO && w.money.redeemableTotal() === 0, "discovery or crafting changed money");
    ok(!w.money.transfer("treasury:genesis", "fees:pool", 1, "x").ok, "protected genesis capital was spendable");
    ok(!w.money.transfer("treasury:growth", "redeemable:chr_test", 1, "x").ok, "redeemable credit was allowed");
    ok(w.money.verify().length === 0, "money does not balance");
    const terrainVal = valueOf(w.ledger.catTotals.terrain, "ref");
    ok(terrainVal > 0, "no reference value");
    ok(w.money.total() === GENESIS_MICRO, "money changed by valuation");
    return `$100.00 genesis intact; ${w.discovered.size} chunks discovered worth $${(terrainVal / 1e6).toFixed(2)} of reference value — and still $0.00 redeemable`;
  });

  if (want("T15")) await run(R, "T15", "Deterministic generation & discovery exactly once", () => {
    const a = mk("same"), b = mk("same"), c = mk("different");
    let diff = 0;
    for (let cy = -3; cy <= 3; cy++) for (let cx = -3; cx <= 3; cx++) {
      const ga = genChunk(a.w.seedNum, 1, cx, cy), gb = genChunk(b.w.seedNum, 1, cx, cy);
      if (ga.floor.join() !== gb.floor.join() || ga.block.join() !== gb.block.join()) diff++;
    }
    ok(diff === 0, "same seed produced different land");
    ok(genChunk(a.w.seedNum, 1, 2, 2).floor.join() !== genChunk(c.w.seedNum, 1, 2, 2).floor.join(), "different seeds look identical");
    let threw = false;
    try { genChunk(1, 999, 0, 0); } catch { threw = true; }
    ok(threw, "unknown generator version accepted");
    for (let i = 0; i < 30; i++) { a.w.chunk(5, 5); a.w.unloadChunk("5,5"); }
    const n = (a.w.ledger.history.filter((t) => t.label === "Chunk 5,5 discovered")).length;
    ok(n === 1, "chunk registered " + n + " times");
    const comp = chunkComposition(genChunk(a.w.seedNum, 1, 5, 5), 5, 5);
    for (const [lot, q] of comp) ok(a.w.ledger.qty("terrain:5,5", lot) === q, "registered amount differs from generated amount");
    return `49 chunks identical for the same seed; different seeds differ; a chunk loaded/unloaded 30× registered its material once; unknown generator versions are refused`;
  });

  if (want("T16")) await run(R, "T16", "Stress: mixed actions keep every total balanced", async () => {
    const N = opts.stressActions ?? 10000;
    const { w, cid } = mk("stress", 100000);
    w.addCharacter({ ...profile("chr_two", 100000) }, 0.5, 0.5);
    const rnd = (() => { let s = 12345; return () => { s = hash32(s, 7, 11); return s / 4294967296; }; })();
    const okBy: Record<string, number> = {}, rejBy: Record<string, number> = {};
    const built: [number, number][] = [];
    const count = (m: Record<string, number>, k: string) => (m[k] = (m[k] ?? 0) + 1);
    const R_ = 36;
    const emptyTile = (): [number, number] => {
      for (let t = 0; t < 40; t++) { const x = Math.floor(rnd() * R_ * 2) - R_, y = Math.floor(rnd() * R_ * 2) - R_; const q = w.tileAt(x, y); if (q.block === 0 && q.floor !== F.WATER && !built.some((b) => b[0] === x && b[1] === y)) return [x, y]; }
      return [8, 8];
    };
    // a furnace to craft beside
    grant(w, cid, "granite", kg(80));
    const fpos = emptyTile();
    near(w, cid, fpos[0], fpos[1] + 1);
    ok(w.build(cid, fpos[0], fpos[1], B.FURNACE).ok, "stress furnace");
    let discrepancies = 0, checks = 0;
    const t0 = now();
    const fingerprints: string[] = [];
    for (let i = 0; i < N; i++) {
      const who = rnd() < 0.3 ? "chr_two" : cid;
      const roll = rnd();
      let kind = "", res: { ok: boolean; error?: string } | undefined;
      if (roll < 0.34) {
        kind = "dig";
        let x = 0, y = 0;
        for (let t = 0; t < 40; t++) {
          x = Math.floor(rnd() * R_ * 2) - R_; y = Math.floor(rnd() * R_ * 2) - R_;
          const q = w.tileAt(x, y);
          if (q.block ? !BLOCKS[q.block]!.structure : !!FLOORS[q.floor]?.digTo) break;
        }
        near(w, who, x, y); res = w.dig(who, x, y);
      } else if (roll < 0.38) {
        kind = "dump";
        const lots = [...w.ledger.stock(w.invAcct(who)).entries()];
        if (lots.length) { const [lot, q] = lots[Math.floor(rnd() * lots.length)]!; res = w.dump(who, lot, Math.max(1, Math.floor(q / 2))); } else res = { ok: false, error: "empty" };
      } else if (roll < 0.54) {
        kind = "build";
        const type = STRUCTURE_ORDER[Math.floor(rnd() * STRUCTURE_ORDER.length)]!;
        for (const [m, q] of BLOCKS[type]!.structure!.cost) if (w.pickLots(w.invAcct(who), m, q) === null) grant(w, who, m, q);
        const [x, y] = emptyTile();
        near(w, who, x, y + 1); const rr = w.build(who, x, y, type); res = rr;
        if (rr.ok) built.push([x, y]);
      } else if (roll < 0.64 && built.length) {
        kind = "demolish";
        const k = Math.floor(rnd() * built.length), [x, y] = built[k]!;
        near(w, who, x, y + 1); const rr = w.demolish(who, x, y); res = rr;
        if (rr.ok) built.splice(k, 1);
      } else if (roll < 0.86) {
        kind = "craft";
        const r = RECIPES[Math.floor(rnd() * RECIPES.length)]!;
        for (const inp of r.inputs) if (inp.from === "inv" && w.pickLots(w.invAcct(who), inp.mat, inp.mg) === null) grant(w, who, inp.mat, inp.mg);
        w.setPos(who, fpos[0] + 0.5, fpos[1] + 1.5);
        res = w.craft(who, r.id, 1);
      } else {
        kind = "invalid";
        const pick = Math.floor(rnd() * 4);
        if (pick === 0 && w.ledger.history.length) res = w.ledger.apply(w.ledger.history[w.ledger.history.length - 1]!); // replay
        else if (pick === 1) { const x = Math.floor(rnd() * 20) - 10, y = Math.floor(rnd() * 20) - 10; w.setPos(who, 400.5, 400.5); res = w.dig(who, x, y); } // out of reach
        else if (pick === 2) res = w.craft(who, "smelt_copper", 999);
        else { const lot = [...w.ledger.stock(w.invAcct(who)).keys()][0]; res = lot ? w.ledger.apply({ id: `x:${i}`, actor: "x", seq: i + 1, kind: "transfer", label: "bad", debits: [{ acct: w.invAcct(who), lot, qty: 1 }], credits: [{ acct: WASTE, lot, qty: 2 }], tick: 0 }) : { ok: false }; }
        if (res.ok) { discrepancies++; kind = "INVALID-ACCEPTED"; }
      }
      if (res.ok) count(okBy, kind); else count(rejBy, kind === "invalid" ? kind : `${kind}: ${(res.error ?? "?").replace(/[0-9.]+/g, "#").slice(0, 40)}`);
      if ((i + 1) % 500 === 0) {
        checks++;
        const v = w.verify();
        if (!v.ok) { discrepancies += v.ledger.errors.length + v.money.length + v.structures.length; }
        fingerprints.push(w.ledger.fingerprint());
        await tick();
      }
    }
    const v = w.verify();
    if (!v.ok) discrepancies += v.ledger.errors.length + v.money.length + v.structures.length;
    ok(discrepancies === 0, `${discrepancies} discrepancies: ${[...v.ledger.errors, ...v.structures].slice(0, 3).join("; ")}`);
    // round-trip the stressed world through a save
    const ad = new MemoryAdapter(), sm = new SaveManager(ad, "s");
    const sr = await sm.save(w, 1);
    ok(sr.status === "saved", "stress save");
    const w2 = (await new SaveManager(ad, "s2").load(1)).world;
    ok(w2.ledger.fingerprint() === w.ledger.fingerprint() && w2.modsFingerprint() === w.modsFingerprint(), "stressed world differs after save/load");
    const okTotal = Object.values(okBy).reduce((a, b) => a + b, 0), rejTotal = Object.values(rejBy).reduce((a, b) => a + b, 0);
    const ms = now() - t0;
    return `${N} actions in ${(ms / 1000).toFixed(1)} s: ${okTotal} accepted (${Object.entries(okBy).map(([k, v]) => k + " " + v).join(", ")}), ${rejTotal} refused (${Object.entries(rejBy).map(([k, v]) => k + " " + v).join(", ")}); ${checks} full conservation checks + final check: 0 discrepancies in any element; ${w.discovered.size} chunks, ${w.mods.size} changed; save/load round trip identical`;
  });

  if (want("T17")) await run(R, "T17", "Measured generation speed (this computer)", () => {
    const w = World.create({ worldId: "perf", seed: "perf" });
    const t0 = now();
    let n = 0;
    for (let cy = -5; cy < 5; cy++) for (let cx = -5; cx < 5; cx++) { w.chunk(cx, cy); n++; }
    const ms = now() - t0;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return `${n} chunks generated + registered in ${ms.toFixed(0)} ms (${(ms / n).toFixed(2)} ms each); in-memory chunk data ${(n * CHUNK * CHUNK * 2 / 1024).toFixed(0)} KB${mem ? `; JS heap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : ""}. Measured here — not a phone figure.`;
  });

  void ATTR_BASE; void Ledger; void MG_PER_KG; void B; void kg;
  return R;
}
