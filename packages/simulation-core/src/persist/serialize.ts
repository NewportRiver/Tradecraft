// DIM-TES-001 — versioned, compact world <-> parts conversion. Saves ONLY what differs from the generated world.
import { CharacterProfile } from "../sim/character";
import { LotKey } from "../sim/materials";
import { Stock, Tx, TxKind } from "../sim/ledger";
import { ATMOSPHERE, ModChunk, StructRec, WASTE, World } from "../sim/world";
import { chunkComposition, genChunk } from "../sim/worldgen";

export const SAVE_VERSION = 1;
export const PART_CHARS = 100_000; // strings of JSON per part: comfortably under the 150 KB target after escaping
const HISTORY_KEEP = 150;
const DISC_PER_PART = 12_000;

type Pairs = [string, number][];
const toPairs = (s: Stock): Pairs => [...s.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
const fromPairs = (p: unknown): Stock => {
  const m: Stock = new Map();
  if (!Array.isArray(p)) return m;
  for (const e of p) if (Array.isArray(e) && typeof e[0] === "string" && Number.isSafeInteger(e[1]) && e[1] > 0) m.set(e[0], e[1]);
  return m;
};

export interface SerializedWorld {
  parts: Record<string, string>; // name -> JSON text
  profiles: Record<string, CharacterProfile>;
  meta: { worldId: string; seed: string; genVersion: number; createdAt: number; chars: string[]; discovered: number; modChunks: number };
}

export function splitByChars(items: string[]): string[][] {
  const out: string[][] = [[]];
  let size = 2;
  for (const it of items) {
    if (out[out.length - 1]!.length && size + it.length + 1 > PART_CHARS) { out.push([]); size = 2; }
    out[out.length - 1]!.push(it);
    size += it.length + 1;
  }
  return out;
}

export function serializeWorld(w: World): SerializedWorld {
  const parts: Record<string, string> = {};
  const hist = w.ledger.history.slice(-HISTORY_KEEP).map((t) => [t.id, t.kind, t.label, t.tick, t.debits.map((l) => [l.acct, l.lot, l.qty]), t.credits.map((l) => [l.acct, l.lot, l.qty])]);
  parts["l"] = JSON.stringify({
    inflow: toPairs(w.ledger.inflow),
    hw: [...w.ledger.hw.entries()],
    env: toPairs(w.ledger.stock(ATMOSPHERE)),
    tick: w.ledger.tick,
    counts: w.ledger.counts,
    money: { balances: [...w.money.balances.entries()], issued: w.money.issued, hw: w.money.hw, fees: w.money.fees, regions: w.money.regions, market: w.money.marketIndexPpm, history: w.money.history.slice(-50) },
    structSeq: w.structSeq,
    history: hist,
  });
  // the waste heap can grow with play: numbered parts
  const wasteRows = toPairs(w.ledger.stock(WASTE)).map((p) => JSON.stringify(p));
  splitByChars(wasteRows).forEach((p, i) => (parts["w" + i] = "[" + p.join(",") + "]"));
  // discovered chunks: flat [cx,cy,cx,cy,...] split into numbered parts
  const flat: number[] = [];
  for (const k of [...w.discovered].sort()) { const [a, b] = k.split(","); flat.push(Number(a), Number(b)); }
  const dparts: number[][] = [];
  for (let i = 0; i < flat.length; i += DISC_PER_PART) dparts.push(flat.slice(i, i + DISC_PER_PART));
  if (!dparts.length) dparts.push([]);
  dparts.forEach((p, i) => (parts["d" + i] = JSON.stringify(p)));
  // modified chunks only
  const recs: string[] = [];
  for (const key of [...w.mods.keys()].sort()) {
    const m = w.mods.get(key)!;
    const [cx, cy] = key.split(",").map(Number);
    const tiles: number[] = [];
    for (const idx of [...m.tiles.keys()].sort((a, b) => a - b)) { const [f, b] = m.tiles.get(idx)!; tiles.push(idx, f, b); }
    const structs = [...m.structs.entries()].sort((a, b) => a[0] - b[0]).map(([idx, s]) => [idx, s.type, s.owner, s.lots, s.seq]);
    recs.push(JSON.stringify([cx, cy, tiles, structs, toPairs(w.ledger.stock(`terrain:${key}`))]));
  }
  const cparts = splitByChars(recs);
  cparts.forEach((p, i) => (parts["c" + i] = "[" + p.join(",") + "]"));
  // character state (inventory + position) — separate from world parts, written in the same atomic save
  const profiles: Record<string, CharacterProfile> = {};
  for (const [id, st] of w.characters) {
    parts["p-" + id] = JSON.stringify({ x: st.x, y: st.y, f: st.facing, inv: toPairs(w.ledger.stock(w.invAcct(id))) });
    const pr = w.profiles.get(id);
    if (pr) profiles[id] = pr;
  }
  return { parts, profiles, meta: { worldId: w.worldId, seed: w.seed, genVersion: w.genVersion, createdAt: w.createdAt, chars: [...w.characters.keys()], discovered: w.discovered.size, modChunks: w.mods.size } };
}

export class SaveCorrupt extends Error { constructor(msg: string) { super(msg); } }
const tick = () => new Promise<void>((r) => setTimeout(r, 0));

export interface ManifestLike { worldId: string; seed: string; genVersion: number; createdAt: number; chars: string[]; parts: Record<string, number> }

/** Rebuild a world from saved parts. Refuses (throws) rather than "fixing" anything that does not balance. */
export async function deserializeWorld(m: ManifestLike, parts: Record<string, string>, profiles: Record<string, CharacterProfile>, onProgress?: (p: number) => void): Promise<World> {
  const w = new World({ worldId: m.worldId, seed: m.seed, genVersion: m.genVersion, createdAt: m.createdAt });
  w.restoring = true;
  const J = (name: string): unknown => { const t = parts[name]; if (t === undefined) throw new SaveCorrupt(`missing part ${name}`); try { return JSON.parse(t); } catch { throw new SaveCorrupt(`unreadable part ${name}`); } };
  const l = J("l") as Record<string, unknown>;
  w.ledger.inflow = fromPairs(l["inflow"]);
  w.ledger.hw = new Map((l["hw"] as [string, number][]).filter((e) => typeof e[0] === "string" && Number.isSafeInteger(e[1])));
  const wasteStock: Stock = new Map();
  for (let i = 0; i < (m.parts["w"] ?? 0); i++) for (const [k, v] of fromPairs(J("w" + i))) wasteStock.set(k, v);
  w.ledger.setAccount(WASTE, wasteStock);
  w.ledger.setAccount(ATMOSPHERE, fromPairs(l["env"]));
  w.ledger.tick = Number(l["tick"]) || 0;
  w.ledger.counts = (l["counts"] as Record<string, number>) ?? {};
  w.structSeq = Number(l["structSeq"]) || 0;
  const mon = l["money"] as Record<string, unknown>;
  w.money.balances = new Map(mon["balances"] as [string, number][]);
  w.money.issued = Number(mon["issued"]);
  w.money.hw = Number(mon["hw"]) || 0;
  if (mon["fees"]) w.money.fees = mon["fees"] as typeof w.money.fees;
  if (Array.isArray(mon["regions"])) w.money.regions = mon["regions"] as typeof w.money.regions;
  if (mon["market"]) w.money.marketIndexPpm = mon["market"] as Record<string, number>;
  if (Array.isArray(mon["history"])) w.money.history = mon["history"] as typeof w.money.history;
  w.ledger.history = ((l["history"] as unknown[][]) ?? []).map((h) => ({
    id: String(h[0]), actor: String(h[0]).split(":")[0]!, seq: Number(String(h[0]).split(":")[1]), kind: h[1] as TxKind, label: String(h[2]), tick: Number(h[3]),
    debits: (h[4] as [string, string, number][]).map(([acct, lot, qty]) => ({ acct, lot, qty })),
    credits: (h[5] as [string, string, number][]).map(([acct, lot, qty]) => ({ acct, lot, qty })),
  })) as Tx[];

  const nd = m.parts["d"] ?? 0;
  for (let i = 0; i < nd; i++) {
    const arr = J("d" + i) as number[];
    for (let k = 0; k + 1 < arr.length; k += 2) w.discovered.add(`${arr[k]},${arr[k + 1]}`);
  }
  const nc = m.parts["c"] ?? 0;
  const withRecord = new Set<string>();
  for (let i = 0; i < nc; i++) {
    const recs = J("c" + i) as unknown[][];
    for (const r of recs) {
      const cx = Number(r[0]), cy = Number(r[1]), key = `${cx},${cy}`;
      const mc: ModChunk = { tiles: new Map(), structs: new Map() };
      const t = r[2] as number[];
      for (let k = 0; k + 2 < t.length + 0; k += 3) mc.tiles.set(t[k]!, [t[k + 1]!, t[k + 2]!]);
      const struct = new Map<LotKey, number>();
      for (const s of r[3] as unknown[][]) {
        const rec: StructRec = { type: Number(s[1]), owner: String(s[2]), lots: s[3] as [LotKey, number][], seq: Number(s[4]) };
        mc.structs.set(Number(s[0]), rec);
        for (const [lot, q] of rec.lots) struct.set(lot, (struct.get(lot) ?? 0) + q);
      }
      w.mods.set(key, mc);
      withRecord.add(key);
      w.ledger.setAccount(`terrain:${key}`, fromPairs(r[4]));
      w.ledger.setAccount(`struct:${key}`, struct);
      if (!w.discovered.has(key)) throw new SaveCorrupt(`chunk ${key} has changes but was never discovered`);
    }
    await tick();
  }
  // unmodified discovered chunks: their ground stock is exactly their generated composition (deterministic per generator version)
  let n = 0;
  const total = w.discovered.size;
  for (const key of w.discovered) {
    if (!withRecord.has(key)) {
      const [cx, cy] = key.split(",").map(Number) as [number, number];
      w.ledger.setAccount(`terrain:${key}`, chunkComposition(genChunk(w.seedNum, w.genVersion, cx, cy), cx, cy));
    }
    if (++n % 150 === 0) { onProgress?.(n / Math.max(1, total)); await tick(); }
  }
  for (const id of m.chars) {
    const pr = profiles[id];
    if (!pr) throw new SaveCorrupt(`missing character ${id}`);
    const p = J("p-" + id) as { x: number; y: number; f: number; inv: unknown };
    w.profiles.set(id, pr);
    w.characters.set(id, { charId: id, x: Number(p.x), y: Number(p.y), facing: ([0, 1, 2, 3].includes(p.f) ? p.f : 0) as 0 | 1 | 2 | 3 });
    w.ledger.setAccount(w.invAcct(id), fromPairs(p.inv));
  }
  w.ledger.rebuildTotals();
  w.restoring = false;
  const v = w.verify();
  if (!v.ok) throw new SaveCorrupt("saved quantities do not balance: " + [...v.ledger.errors, ...v.money, ...v.structures].slice(0, 3).join("; "));
  onProgress?.(1);
  return w;
}
