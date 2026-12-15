// DIM-TES-001 — economic foundation. SIMULATED money only: no wallets, no keys, no live settlement.
// Money is integer micro-dollars (1 $ = 1,000,000 µ$). Material valuations are informational and never
// create currency: resource discovery/crafting/construction never touch this ledger.
import { MATERIALS, MG_PER_KG } from "./materials";
import type { Stock } from "./ledger";
import { lotMat } from "./materials";

export const GENESIS_MICRO = 100_000_000; // $100.00 protected genesis capital

export type MoneyAccount =
  | "treasury:genesis" // protected world capital — can never be debited in M1
  | "treasury:growth" // protected growth reserve (future fee income)
  | "settlement:reserve" // reserve backing future external settlement (unused in M1)
  | "fees:pool"; // transaction-fee collection (rate is 0 in M1)

export interface MoneyTx { id: string; from: string; to: string; amount: number; memo: string; tick: number }

export interface FeeSchedule { transferFeeBps: number; marketFeeBps: number }
export interface RegionalFactors {
  regionId: string; laborCostPpm: number; energyCostPpm: number; transportCostPpm: number;
  demandPpm: number; supplyPpm: number; populationIndexPpm: number; taxRateBps: number;
}
export interface OwnerRecord { entityId: string; kind: "citizen" | "organization" | "government" | "world" }

export const DEFAULT_REGION: RegionalFactors = {
  regionId: "region:origin", laborCostPpm: 1_000_000, energyCostPpm: 1_000_000, transportCostPpm: 1_000_000,
  demandPpm: 1_000_000, supplyPpm: 1_000_000, populationIndexPpm: 1_000_000, taxRateBps: 0,
};
export const DEFAULT_FEES: FeeSchedule = { transferFeeBps: 0, marketFeeBps: 0 };

export class MoneyLedger {
  balances = new Map<string, number>();
  issued = GENESIS_MICRO;
  history: MoneyTx[] = [];
  hw = 0;
  fees: FeeSchedule = { ...DEFAULT_FEES };
  regions: RegionalFactors[] = [{ ...DEFAULT_REGION }];
  /** Dynamic market valuation multipliers (ppm of reference value). The market engine arrives in a later milestone. */
  marketIndexPpm: Record<string, number> = {};

  constructor() {
    this.balances.set("treasury:genesis", GENESIS_MICRO);
    for (const a of ["treasury:growth", "settlement:reserve", "fees:pool"]) this.balances.set(a, 0);
  }
  balance(a: string): number { return this.balances.get(a) ?? 0; }

  transfer(from: string, to: string, amount: number, memo: string): { ok: true } | { ok: false; error: string } {
    if (!Number.isSafeInteger(amount) || amount <= 0) return { ok: false, error: "amount must be a positive whole number of micro-dollars" };
    if (from === "treasury:genesis") return { ok: false, error: "protected genesis capital cannot be spent" };
    if (to.startsWith("redeemable:") || to.startsWith("external:")) return { ok: false, error: "redeemable balances and external settlement are not enabled in this milestone" };
    if (this.balance(from) < amount) return { ok: false, error: "insufficient balance" };
    this.balances.set(from, this.balance(from) - amount);
    this.balances.set(to, this.balance(to) + amount);
    this.hw++;
    this.history.push({ id: `money:${this.hw}`, from, to, amount, memo, tick: this.hw });
    return { ok: true };
  }
  total(): number { let s = 0; for (const v of this.balances.values()) s += v; return s; }
  redeemableTotal(): number { let s = 0; for (const [k, v] of this.balances) if (k.startsWith("redeemable:")) s += v; return s; }
  verify(): string[] {
    const e: string[] = [];
    if (this.total() !== this.issued) e.push(`money supply ${this.total()} differs from issued ${this.issued}`);
    if (this.balance("treasury:genesis") < GENESIS_MICRO) e.push("genesis capital was reduced");
    for (const [k, v] of this.balances) if (!Number.isSafeInteger(v) || v < 0) e.push(`bad balance ${k}`);
    return e;
  }
  marketValuePerKg(mat: string): number {
    const m = MATERIALS[mat];
    if (!m) return 0;
    const idx = this.marketIndexPpm[mat] ?? 1_000_000;
    return Number((BigInt(m.refValue) * BigInt(idx)) / 1_000_000n);
  }
}

/** Informational valuation of a stock (micro-dollars). Not currency. */
export function valueOf(stock: Stock, mode: "ref" | "market", money?: MoneyLedger): number {
  let total = 0n;
  for (const [lot, q] of stock) {
    const m = lotMat(lot);
    const per = mode === "ref" ? MATERIALS[m]?.refValue ?? 0 : money ? money.marketValuePerKg(m) : MATERIALS[m]?.refValue ?? 0;
    total += (BigInt(q) * BigInt(per)) / BigInt(MG_PER_KG);
  }
  return Number(total);
}
