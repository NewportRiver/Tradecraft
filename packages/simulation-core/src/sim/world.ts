// DIM-TES-001 — the world simulation. Authoritative rules for gathering, building, demolishing and crafting.
// Pure logic: no graphics, no storage, no network. A renderer or a server can both drive it.
import { CharacterProfile, CharacterState, capacityMg, reachTiles } from "./character";
import { Category, Ledger, Line, Tx, TxKind } from "./ledger";
import { LotKey, MATERIALS, MG_PER_KG, lotKey, lotMat, lotOrigin } from "./materials";
import { MoneyLedger } from "./economy";
import { RECIPE_BY_ID, Recipe } from "./recipes";
import { B, BLOCKS, Comp, F, FLOORS, blockSolid, floorSolid, kg } from "./tiles";
import { CHUNK, CHUNK_TILES, GEN_VERSION, chunkComposition, chunkKey, genChunk, hashString } from "./worldgen";

export interface StructRec { type: number; owner: string; lots: [LotKey, number][]; seq: number }
export interface ModChunk { tiles: Map<number, [number, number]>; structs: Map<number, StructRec> }
export interface Chunk { cx: number; cy: number; key: string; floor: Uint8Array; block: Uint8Array; ver: number }
export type WorldEvent = { type: "tile"; cx: number; cy: number; idx: number } | { type: "tx"; tx: Tx } | { type: "chunk-discovered"; key: string };
export type ActionResult = { ok: true; tx: Tx; msg: string } | { ok: false; error: string };

export const WORLD_ACTOR = "world";
export const WASTE = "waste:world";
export const ATMOSPHERE = "env:atmosphere";
export const ATM_OXYGEN_MG = kg(1_000_000); // local air column registered at world creation
export const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

export interface WorldOpts { worldId: string; seed: string; genVersion?: number; createdAt?: number }

export class World {
  worldId: string;
  seed: string;
  seedNum: number;
  genVersion: number;
  createdAt: number;
  ledger = new Ledger();
  money = new MoneyLedger();
  chunks = new Map<string, Chunk>();
  mods = new Map<string, ModChunk>();
  discovered = new Set<string>();
  characters = new Map<string, CharacterState>();
  profiles = new Map<string, CharacterProfile>();
  listeners: ((e: WorldEvent) => void)[] = [];
  structSeq = 0;
  /** world rule: when true, discovering a chunk is allowed (false only while a save is being restored) */
  restoring = false;

  constructor(o: WorldOpts) {
    this.worldId = o.worldId;
    this.seed = o.seed;
    this.seedNum = hashString(o.seed);
    this.genVersion = o.genVersion ?? GEN_VERSION;
    this.createdAt = o.createdAt ?? Date.now();
  }

  /** A brand-new world: registers the atmosphere (once) as the first discovery. */
  static create(o: WorldOpts): World {
    const w = new World(o);
    const tx = w.makeTx(WORLD_ACTOR, "discovery", "Atmosphere registered", [], [{ acct: ATMOSPHERE, lot: lotKey("oxygen", "atm"), qty: ATM_OXYGEN_MG }]);
    const r = w.ledger.apply(tx);
    if (!r.ok) throw new Error("atmosphere: " + r.error);
    return w;
  }

  on(fn: (e: WorldEvent) => void): void { this.listeners.push(fn); }
  private emit(e: WorldEvent): void { for (const l of this.listeners) l(e); }

  makeTx(actor: string, kind: TxKind, label: string, debits: Line[], credits: Line[]): Tx {
    const seq = this.ledger.nextSeq(actor);
    return { id: `${actor}:${seq}`, actor, seq, kind, label, debits, credits, tick: this.ledger.tick + 1 };
  }

  // ---------- chunks ----------
  chunk(cx: number, cy: number): Chunk {
    const key = chunkKey(cx, cy);
    const have = this.chunks.get(key);
    if (have) return have;
    const g = genChunk(this.seedNum, this.genVersion, cx, cy);
    if (!this.discovered.has(key)) this.discover(cx, cy, g);
    const c: Chunk = { cx, cy, key, floor: g.floor, block: g.block, ver: 0 };
    const m = this.mods.get(key);
    if (m) for (const [idx, [f, b]] of m.tiles) { c.floor[idx] = f; c.block[idx] = b; }
    this.chunks.set(key, c);
    return c;
  }
  /** Registers a chunk's natural material exactly once (resource DISCOVERY — matter enters the boundary). */
  private discover(cx: number, cy: number, g: { floor: Uint8Array; block: Uint8Array }): void {
    const key = chunkKey(cx, cy);
    if (this.discovered.has(key)) return; // exactly once
    const comp = chunkComposition(g, cx, cy);
    const credits: Line[] = [];
    for (const [lot, qty] of comp) credits.push({ acct: `terrain:${key}`, lot, qty });
    if (credits.length) {
      const tx = this.makeTx(WORLD_ACTOR, "discovery", `Chunk ${key} discovered`, [], credits);
      const r = this.ledger.apply(tx);
      if (!r.ok) throw new Error("discovery rejected: " + r.error);
    }
    this.discovered.add(key);
    this.emit({ type: "chunk-discovered", key });
  }
  unloadChunk(key: string): void { this.chunks.delete(key); }
  loadedCount(): number { return this.chunks.size; }

  tileAt(x: number, y: number): { floor: number; block: number; chunk: Chunk; idx: number } {
    const cx = Math.floor(x / CHUNK), cy = Math.floor(y / CHUNK);
    const chunk = this.chunk(cx, cy);
    const idx = (y - cy * CHUNK) * CHUNK + (x - cx * CHUNK);
    return { floor: chunk.floor[idx]!, block: chunk.block[idx]!, chunk, idx };
  }
  isSolid(x: number, y: number): boolean {
    const t = this.tileAt(Math.floor(x), Math.floor(y));
    return floorSolid(t.floor) || blockSolid(t.block);
  }
  structAt(x: number, y: number): StructRec | undefined {
    const t = this.tileAt(x, y);
    return this.mods.get(t.chunk.key)?.structs.get(t.idx);
  }

  private setTile(chunk: Chunk, idx: number, floor: number, block: number): void {
    chunk.floor[idx] = floor;
    chunk.block[idx] = block;
    chunk.ver++;
    let m = this.mods.get(chunk.key);
    if (!m) { m = { tiles: new Map(), structs: new Map() }; this.mods.set(chunk.key, m); }
    m.tiles.set(idx, [floor, block]);
    this.emit({ type: "tile", cx: chunk.cx, cy: chunk.cy, idx });
  }

  // ---------- characters ----------
  addCharacter(p: CharacterProfile, x = 0.5, y = 0.5): void {
    this.profiles.set(p.charId, p);
    if (!this.characters.has(p.charId)) this.characters.set(p.charId, { charId: p.charId, x, y, facing: 0 });
  }
  setPos(charId: string, x: number, y: number): void {
    const c = this.characters.get(charId);
    if (c) { c.x = x; c.y = y; }
  }
  invAcct = (charId: string): string => `inv:${charId}`;
  invMass(charId: string): number { return this.ledger.accountMass(this.invAcct(charId)); }
  capacity(charId: string): number {
    const p = this.profiles.get(charId);
    return p ? capacityMg(p.attrs) : 0;
  }
  private inReach(charId: string, tx: number, ty: number): string | null {
    const c = this.characters.get(charId), p = this.profiles.get(charId);
    if (!c || !p) return "unknown character";
    const d = Math.hypot(tx + 0.5 - c.x, ty + 0.5 - c.y);
    return d <= reachTiles(p.attrs) ? null : "Too far away — move closer";
  }

  // ---------- helpers ----------
  /** Choose lots of one material from an account, in deterministic order. */
  pickLots(acct: string, mat: string, mg: number): [LotKey, number][] | null {
    const s = this.ledger.stock(acct);
    const lots = [...s.keys()].filter((l) => lotMat(l) === mat).sort();
    const out: [LotKey, number][] = [];
    let need = mg;
    for (const l of lots) {
      if (need <= 0) break;
      const take = Math.min(need, s.get(l)!);
      out.push([l, take]);
      need -= take;
    }
    return need > 0 ? null : out;
  }
  private compLines(acct: string, comp: Comp, origin: string, mult = 1): Line[] {
    return comp.map(([m, q]) => ({ acct, lot: lotKey(m, origin), qty: q * mult }));
  }
  private commit(tx: Tx, msg: string): ActionResult {
    const r = this.ledger.apply(tx);
    if (!r.ok) return fail(r.error);
    this.emit({ type: "tx", tx });
    return { ok: true, tx, msg };
  }

  // ---------- actions ----------
  /** Gather: moves material from the ground (terrain) into the character's bag. */
  dig(charId: string, x: number, y: number): ActionResult {
    const far = this.inReach(charId, x, y);
    if (far) return fail(far);
    const t = this.tileAt(x, y);
    const origin = t.chunk.key;
    let comp: Comp, nf = t.floor, nb = 0, label: string;
    if (t.block !== 0) {
      const bd = BLOCKS[t.block];
      if (!bd) return fail("Unknown block");
      if (bd.structure) return fail("That is a structure — demolish it instead");
      comp = bd.comp; label = `Gathered ${bd.name}`;
    } else {
      const fd = FLOORS[t.floor];
      if (!fd || !fd.digTo) return fail("Nothing left to dig here");
      comp = fd.comp; nf = fd.digTo; label = `Dug ${fd.name}`;
    }
    const debits = this.compLines(`terrain:${origin}`, comp, origin);
    const credits = this.compLines(this.invAcct(charId), comp, origin);
    const mass = comp.reduce((s, [, q]) => s + q, 0);
    if (this.invMass(charId) + mass > this.capacity(charId)) return fail("Your bag is too full");
    const tx = this.makeTx(charId, "extraction", label, debits, credits);
    const r = this.commit(tx, label);
    if (!r.ok) return r;
    this.setTile(t.chunk, t.idx, nf, nb);
    return r;
  }

  /** Construction: moves material from the bag into a structure placed on an empty tile. */
  build(charId: string, x: number, y: number, type: number): ActionResult {
    const def = BLOCKS[type];
    if (!def?.structure) return fail("Not a buildable structure");
    const far = this.inReach(charId, x, y);
    if (far) return fail(far);
    const t = this.tileAt(x, y);
    if (t.block !== 0) return fail("That spot is occupied");
    if (floorSolid(t.floor)) return fail("You cannot build on water");
    if (def.solid) {
      for (const c of this.characters.values()) if (Math.abs(c.x - (x + 0.5)) < 0.85 && Math.abs(c.y - (y + 0.5)) < 0.85) return fail("Someone is standing there");
    }
    const picked: [LotKey, number][] = [];
    for (const [mat, mg] of def.structure.cost) {
      const p = this.pickLots(this.invAcct(charId), mat, mg);
      if (!p) return fail(`You need ${(mg / MG_PER_KG).toString()} kg of ${MATERIALS[mat]!.name}`);
      picked.push(...p);
    }
    const key = t.chunk.key;
    const debits: Line[] = picked.map(([lot, qty]) => ({ acct: this.invAcct(charId), lot, qty }));
    const credits: Line[] = picked.map(([lot, qty]) => ({ acct: `struct:${key}`, lot, qty }));
    const tx = this.makeTx(charId, "construction", `Built ${def.name}`, debits, credits);
    const r = this.commit(tx, `Built ${def.name}`);
    if (!r.ok) return r;
    this.setTile(t.chunk, t.idx, t.floor, type);
    this.mods.get(key)!.structs.set(t.idx, { type, owner: charId, lots: picked, seq: tx.seq });
    return r;
  }

  /** Demolition: structure material becomes recoverable resources (bag) and waste. Nothing disappears. */
  demolish(charId: string, x: number, y: number): ActionResult {
    const far = this.inReach(charId, x, y);
    if (far) return fail(far);
    const t = this.tileAt(x, y);
    const key = t.chunk.key;
    const rec = this.mods.get(key)?.structs.get(t.idx);
    const def = BLOCKS[t.block];
    if (!rec || !def?.structure) return fail("There is nothing to demolish here");
    const bps = def.structure.recoverBps;
    const debits: Line[] = [], credits: Line[] = [];
    let recovered = 0;
    for (const [lot, qty] of rec.lots) {
      const back = Math.floor((qty * bps) / 10000);
      const rest = qty - back;
      debits.push({ acct: `struct:${key}`, lot, qty });
      if (back > 0) { credits.push({ acct: this.invAcct(charId), lot, qty: back }); recovered += back; }
      if (rest > 0) credits.push({ acct: WASTE, lot, qty: rest });
    }
    if (this.invMass(charId) + recovered > this.capacity(charId)) return fail("Your bag is too full to carry the recovered material");
    const tx = this.makeTx(charId, "demolition", `Demolished ${def.name}`, debits, credits);
    const r = this.commit(tx, `Demolished ${def.name}`);
    if (!r.ok) return r;
    this.setTile(t.chunk, t.idx, t.floor, 0);
    this.mods.get(key)!.structs.delete(t.idx);
    return r;
  }

  /** Put material from the bag onto the waste heap (it stays accounted and can be recycled). */
  dump(charId: string, lot: LotKey, mg: number): ActionResult {
    if (!Number.isSafeInteger(mg) || mg <= 0) return fail("Invalid amount");
    if (this.ledger.qty(this.invAcct(charId), lot) < mg) return fail("You do not have that much");
    const tx = this.makeTx(charId, "transfer", `Dumped ${MATERIALS[lotMat(lot)]!.name} on the waste heap`, [{ acct: this.invAcct(charId), lot, qty: mg }], [{ acct: WASTE, lot, qty: mg }]);
    return this.commit(tx, tx.label);
  }

  hasStationNear(charId: string, station: "furnace", radius = 3.5): boolean {
    const c = this.characters.get(charId);
    if (!c) return false;
    const want = station === "furnace" ? B.FURNACE : -1;
    const r = Math.ceil(radius);
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      const tx = Math.floor(c.x) + i, ty = Math.floor(c.y) + j;
      if (Math.hypot(tx + 0.5 - c.x, ty + 0.5 - c.y) > radius) continue;
      const t = this.tileAt(tx, ty);
      if (t.block === want) return true;
    }
    return false;
  }

  /** Crafting / recycling: every input and every output (products, byproducts, waste, emissions) is accounted. */
  craft(charId: string, recipeId: string, times = 1): ActionResult {
    const r = RECIPE_BY_ID[recipeId];
    if (!r) return fail("Unknown recipe");
    if (!Number.isInteger(times) || times < 1 || times > 1000) return fail("Invalid amount");
    if (!this.profiles.has(charId)) return fail("unknown character");
    if (r.station && !this.hasStationNear(charId, r.station)) return fail("You need a furnace nearby");
    const plan = this.planCraft(charId, r, times);
    if (typeof plan === "string") return fail(plan);
    const tx = this.makeTx(charId, r.kind === "recycling" ? "recycling" : "transformation", r.name, plan.debits, plan.credits);
    return this.commit(tx, `${r.name} ×${times}`);
  }
  planCraft(charId: string, r: Recipe, times: number): { debits: Line[]; credits: Line[] } | string {
    const debits: Line[] = [], credits: Line[] = [];
    for (const i of r.inputs) {
      const need = i.mg * times;
      if (i.from === "atm") { debits.push({ acct: ATMOSPHERE, lot: lotKey(i.mat, "atm"), qty: need }); continue; }
      const acct = i.from === "waste" ? WASTE : this.invAcct(charId);
      const p = this.pickLots(acct, i.mat, need);
      if (!p) return `You need ${(need / MG_PER_KG).toString()} kg of ${MATERIALS[i.mat]!.name}${i.from === "waste" ? " in the waste heap" : ""}`;
      for (const [lot, qty] of p) debits.push({ acct, lot, qty });
    }
    let invDelta = 0;
    for (const d of debits) if (d.acct === this.invAcct(charId)) invDelta -= d.qty;
    for (const o of r.outputs) {
      const q = o.mg * times;
      if (o.to === "atm") credits.push({ acct: ATMOSPHERE, lot: lotKey(o.mat, "atm"), qty: q });
      else if (o.to === "waste") credits.push({ acct: WASTE, lot: lotKey(o.mat, "r:" + r.id), qty: q });
      else { credits.push({ acct: this.invAcct(charId), lot: lotKey(o.mat, "r:" + r.id), qty: q }); invDelta += q; }
    }
    if (this.invMass(charId) + invDelta > this.capacity(charId)) return "Your bag is too full for the results";
    return { debits, credits };
  }

  // ---------- diagnostics ----------
  /** Structure records must match the structure accounts exactly. */
  verifyStructures(): string[] {
    const errs: string[] = [];
    const want = new Map<string, Map<LotKey, number>>();
    for (const [key, m] of this.mods) for (const rec of m.structs.values()) {
      let s = want.get(key);
      if (!s) { s = new Map(); want.set(key, s); }
      for (const [lot, q] of rec.lots) s.set(lot, (s.get(lot) ?? 0) + q);
    }
    for (const [acct, s] of this.ledger.accounts) {
      if (!acct.startsWith("struct:")) continue;
      const k = acct.slice(7), w = want.get(k);
      for (const [lot, q] of s) if ((w?.get(lot) ?? 0) !== q) errs.push(`structure stock mismatch ${k} ${lot}`);
    }
    for (const [k, w] of want) for (const [lot, q] of w) if (this.ledger.qty(`struct:${k}`, lot) !== q) errs.push(`structure record mismatch ${k} ${lot}`);
    return errs;
  }
  verify(): { ok: boolean; ledger: ReturnType<Ledger["verify"]>; money: string[]; structures: string[] } {
    const ledger = this.ledger.verify();
    const money = this.money.verify();
    const structures = this.verifyStructures();
    return { ok: ledger.ok && money.length === 0 && structures.length === 0, ledger, money, structures };
  }
  categoryMass(c: Category): number {
    let s = 0;
    for (const q of this.ledger.catTotals[c].values()) s += q;
    return s;
  }
  /** Stable fingerprint of every world modification (for save/load equality tests). */
  modsFingerprint(): string {
    let h = 0x811c9dc5;
    const mix = (n: number) => { h ^= n & 0xff; h = Math.imul(h, 0x01000193) >>> 0; h ^= (n >>> 8) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; };
    for (const key of [...this.mods.keys()].sort()) {
      for (const ch of key) mix(ch.charCodeAt(0));
      const m = this.mods.get(key)!;
      for (const idx of [...m.tiles.keys()].sort((a, b) => a - b)) { const [f, b] = m.tiles.get(idx)!; mix(idx); mix(f); mix(b); }
      for (const idx of [...m.structs.keys()].sort((a, b) => a - b)) {
        const s = m.structs.get(idx)!;
        mix(idx); mix(s.type);
        for (const [lot, q] of s.lots) { for (const ch of lot) mix(ch.charCodeAt(0)); mix(q & 0xffff); mix(Math.floor(q / 65536) & 0xffff); }
      }
    }
    return h.toString(16);
  }
}
export { CHUNK, CHUNK_TILES, lotOrigin };
