// DIM-TES-001 — the material ledger. Every physical quantity lives in exactly one account;
// every change is a Tx that is validated whole, then committed whole (atomic), exactly once.
import { ElementId, ELEMENTS, LotKey, MATERIALS, addElements, lotMat } from "./materials";

export type TxKind = "discovery" | "extraction" | "construction" | "demolition" | "transformation" | "recycling" | "transfer" | "creation";
export type Category = "terrain" | "inv" | "struct" | "waste" | "env";
export const CATEGORIES: Category[] = ["terrain", "inv", "struct", "waste", "env"];
export const CATEGORY_LABEL: Record<Category, string> = { terrain: "Ground", inv: "Bags", struct: "Structures", waste: "Waste", env: "Environment" };

export interface Line { acct: string; lot: LotKey; qty: number }
export interface Tx {
  id: string; // `${actor}:${seq}` — unique, never reusable
  actor: string;
  seq: number; // strictly increasing per actor (high-water mark prevents replays)
  kind: TxKind;
  label: string;
  debits: Line[];
  credits: Line[];
  tick: number;
}

export type Stock = Map<LotKey, number>;

export interface ApplyHooks { faultAfterValidate?: boolean; faultMidCommit?: boolean }

export interface ConservationReport {
  ok: boolean;
  errors: string[];
  elements: { id: ElementId; name: string; expected: string; actual: string; delta: string }[];
  totalMassMg: number;
  byCategory: Record<Category, number>;
}

const KNOWN_PREFIX = new Set<string>(["terrain", "inv", "struct", "waste", "env"]);
const FAULT = "injected fault";

export const catOf = (acct: string): Category => acct.slice(0, acct.indexOf(":")) as Category;

export class Ledger {
  accounts = new Map<string, Stock>();
  catTotals: Record<Category, Stock> = { terrain: new Map(), inv: new Map(), struct: new Map(), waste: new Map(), env: new Map() };
  inflow: Stock = new Map(); // matter that entered the simulation boundary by DISCOVERY, per material (compact)
  hw = new Map<string, number>(); // per-actor high-water sequence number
  history: Tx[] = [];
  historyCap = 1000;
  counts: Record<string, number> = {};
  rejected = 0;
  lastRejections: { id: string; reason: string }[] = [];
  tick = 0;

  stock(acct: string): Stock {
    return this.accounts.get(acct) ?? new Map();
  }
  qty(acct: string, lot: LotKey): number {
    return this.accounts.get(acct)?.get(lot) ?? 0;
  }
  accountMass(acct: string): number {
    let s = 0;
    for (const q of this.accounts.get(acct)?.values() ?? []) s += q;
    return s;
  }
  nextSeq(actor: string): number {
    return (this.hw.get(actor) ?? 0) + 1;
  }

  /** Validate a transaction against the current state without changing anything. null = valid. */
  check(tx: Tx): string | null {
    if (tx.kind === "creation") return "creating matter out of nothing is not permitted";
    if (!tx.actor || !Number.isSafeInteger(tx.seq) || tx.seq <= 0) return "malformed transaction id";
    if (tx.id !== `${tx.actor}:${tx.seq}`) return "transaction id does not match actor/sequence";
    if (tx.seq <= (this.hw.get(tx.actor) ?? 0)) return "duplicate or stale transaction (already executed)";
    if (tx.credits.length === 0) return "transaction has no credits";
    for (const l of [...tx.debits, ...tx.credits]) {
      if (typeof l.acct !== "string" || !KNOWN_PREFIX.has(l.acct.slice(0, l.acct.indexOf(":")))) return `unknown account ${l.acct}`;
      if (!MATERIALS[lotMat(l.lot)]) return `unknown material in lot ${l.lot}`;
      if (!Number.isSafeInteger(l.qty) || l.qty <= 0) return `quantity must be a positive whole number (${l.qty})`;
    }
    const debitByLot = sumByLot(tx.debits);
    const creditByLot = sumByLot(tx.credits);
    if (tx.kind === "discovery") {
      if (tx.debits.length) return "discovery cannot debit an account";
      for (const c of tx.credits) {
        const cat = catOf(c.acct);
        if (cat !== "terrain" && cat !== "env") return "discovery may only enter ground or environment";
      }
    } else if (tx.kind === "transformation" || tx.kind === "recycling") {
      if (!tx.debits.length) return "transformation has no inputs";
      const a = new Map<ElementId, bigint>(), b = new Map<ElementId, bigint>();
      for (const d of tx.debits) addElements(a, lotMat(d.lot), d.qty);
      for (const c of tx.credits) addElements(b, lotMat(c.lot), c.qty);
      for (const e of ELEMENTS) {
        if ((a.get(e.id) ?? 0n) !== (b.get(e.id) ?? 0n)) return `element ${e.id} not conserved by transformation`;
      }
    } else {
      if (!tx.debits.length) return "transfer has no source";
      if (debitByLot.size !== creditByLot.size) return "transfer is not balanced";
      for (const [lot, q] of debitByLot) if (creditByLot.get(lot) !== q) return `transfer of ${lot} is not balanced`;
    }
    const need = new Map<string, number>();
    for (const d of tx.debits) {
      const k = d.acct + "\u0000" + d.lot;
      need.set(k, (need.get(k) ?? 0) + d.qty);
    }
    for (const [k, q] of need) {
      const [acct, lot] = k.split("\u0000") as [string, string];
      if (this.qty(acct, lot) < q) return `not enough ${lotMat(lot)} in ${acct}`;
    }
    for (const c of tx.credits) {
      if (this.qty(c.acct, c.lot) + c.qty > Number.MAX_SAFE_INTEGER) return "quantity overflow";
    }
    return null;
  }

  /** Validate, then commit all-or-nothing. */
  apply(tx: Tx, hooks?: ApplyHooks): { ok: true } | { ok: false; error: string } {
    const err = this.check(tx);
    if (err) {
      this.rejected++;
      this.lastRejections.unshift({ id: tx.id, reason: err });
      if (this.lastRejections.length > 40) this.lastRejections.length = 40;
      return { ok: false, error: err };
    }
    if (hooks?.faultAfterValidate) throw new Error(FAULT);
    this.commit(tx, hooks);
    return { ok: true };
  }

  /** Commit a transaction that passed check(). Staged on a copy so even a fault mid-commit leaves the previous state. */
  private commit(tx: Tx, hooks?: ApplyHooks): void {
    const touched = new Map<string, Stock>();
    const work = (acct: string): Stock => {
      let s = touched.get(acct);
      if (!s) { s = new Map(this.stock(acct)); touched.set(acct, s); }
      return s;
    };
    for (const d of tx.debits) {
      const s = work(d.acct);
      const left = (s.get(d.lot) ?? 0) - d.qty;
      if (left < 0) throw new Error("internal: negative stock after validation");
      if (left === 0) s.delete(d.lot); else s.set(d.lot, left);
    }
    if (hooks?.faultMidCommit) throw new Error(FAULT); // nothing has been written yet
    for (const c of tx.credits) {
      const s = work(c.acct);
      s.set(c.lot, (s.get(c.lot) ?? 0) + c.qty);
    }
    // ---- from here on nothing can throw: publish ----
    for (const [acct, s] of touched) {
      if (s.size === 0) this.accounts.delete(acct); else this.accounts.set(acct, s);
    }
    for (const d of tx.debits) addTo(this.catTotals[catOf(d.acct)], d.lot, -d.qty);
    for (const c of tx.credits) addTo(this.catTotals[catOf(c.acct)], c.lot, c.qty);
    if (tx.kind === "discovery") for (const c of tx.credits) addTo(this.inflow, lotMat(c.lot), c.qty); // keyed by material id
    this.hw.set(tx.actor, tx.seq);
    this.counts[tx.kind] = (this.counts[tx.kind] ?? 0) + 1;
    this.tick++;
    this.history.push(tx);
    if (this.history.length > this.historyCap) this.history.splice(0, this.history.length - this.historyCap);
  }

  // ---- load-time restoration (not transactions: guarded by verify()) ----
  setAccount(acct: string, stock: Stock): void {
    if (stock.size === 0) this.accounts.delete(acct); else this.accounts.set(acct, stock);
  }
  rebuildTotals(): void {
    for (const c of CATEGORIES) this.catTotals[c] = new Map();
    for (const [acct, s] of this.accounts) for (const [lot, q] of s) addTo(this.catTotals[catOf(acct)], lot, q);
  }

  // ---- reporting ----
  elementTotals(stocks: Iterable<Stock>): Map<ElementId, bigint> {
    const m = new Map<ElementId, bigint>();
    for (const s of stocks) for (const [lot, q] of s) addElements(m, lotMat(lot), q);
    return m;
  }

  /** Full recomputation from the raw accounts. Never "fixes" anything — only reports. */
  verify(): ConservationReport {
    const errors: string[] = [];
    const have = this.elementTotals(this.accounts.values());
    const want = this.elementTotals([this.inflow]);
    const elements = ELEMENTS.map((e) => {
      const a = have.get(e.id) ?? 0n, w = want.get(e.id) ?? 0n;
      if (a !== w) errors.push(`${e.name}: ${a - w > 0n ? "+" : ""}${(a - w) / 1_000_000n} mg unaccounted`);
      return { id: e.id, name: e.name, expected: (w / 1_000_000n).toString(), actual: (a / 1_000_000n).toString(), delta: ((a - w) / 1_000_000n).toString() };
    });
    const byCategory = { terrain: 0, inv: 0, struct: 0, waste: 0, env: 0 } as Record<Category, number>;
    const recomputed: Record<Category, Stock> = { terrain: new Map(), inv: new Map(), struct: new Map(), waste: new Map(), env: new Map() };
    for (const [acct, s] of this.accounts) {
      for (const [lot, q] of s) {
        if (!Number.isSafeInteger(q) || q <= 0) errors.push(`bad quantity ${q} for ${lot} in ${acct}`);
        addTo(recomputed[catOf(acct)], lot, q);
        byCategory[catOf(acct)] += q;
      }
    }
    for (const c of CATEGORIES) {
      const a = recomputed[c], b = this.catTotals[c];
      const keys = new Set([...a.keys(), ...b.keys()]);
      for (const k of keys) if ((a.get(k) ?? 0) !== (b.get(k) ?? 0)) errors.push(`running total mismatch ${c}/${k}`);
    }
    let totalMassMg = 0;
    for (const v of Object.values(byCategory)) totalMassMg += v;
    return { ok: errors.length === 0, errors, elements, totalMassMg, byCategory };
  }

  /** Stable fingerprint of all quantities (for "state unchanged / state identical" checks). */
  fingerprint(): string {
    let h = 0x811c9dc5;
    const mix = (s: string) => { for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } };
    const accts = [...this.accounts.keys()].sort();
    for (const a of accts) {
      mix(a);
      const s = this.accounts.get(a)!;
      for (const lot of [...s.keys()].sort()) { mix(lot); mix(String(s.get(lot))); }
    }
    mix("|" + [...this.hw.entries()].sort().map(([k, v]) => `${k}=${v}`).join(","));
    return h.toString(16) + ":" + this.accounts.size;
  }
}

function sumByLot(lines: Line[]): Map<LotKey, number> {
  const m = new Map<LotKey, number>();
  for (const l of lines) m.set(l.lot, (m.get(l.lot) ?? 0) + l.qty);
  return m;
}
export function addTo(m: Stock, lot: LotKey, q: number): void {
  const v = (m.get(lot) ?? 0) + q;
  if (v === 0) m.delete(lot); else m.set(lot, v);
}
