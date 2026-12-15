// DIM-TES-001 — save manager: revisions, atomic side-switching, conflict detection, checkpoints, backups.
// The cloud copy is the primary state. Two saves that both "balance" are NEVER merged: a conflict is surfaced.
// Extracted cleanly with zero browser DOM dependencies; optional key-value store may be injected into deviceTag().
import { CharacterProfile } from "../sim/character";
import { World } from "../sim/world";
import { SAVE_VERSION, SaveCorrupt, deserializeWorld, serializeWorld } from "./serialize";
import { StorageAdapter, VersionConflict } from "./storage";

export const SLOTS = [1, 2, 3];
const SIDES = ["a", "b", "c"];

export interface CheckpointRef { rev: number; side: string; dev: string; savedAt: number }

export interface Manifest {
  fmt: "dimensius-save"; saveVersion: number;
  worldId: string; seed: string; genVersion: number; createdAt: number;
  rev: number; baseRev: number; writer: string; dev: string; side: string; savedAt: number;
  chars: string[]; charNames: string[]; parts: Record<string, number>; sums: Record<string, string>; bytes: number;
  checkpoints: CheckpointRef[]; discovered: number; modChunks: number;
}

export interface SlotInfo { slot: number; manifest: Manifest }

export type SaveResult =
  | { status: "saved"; rev: number; bytes: number; offline?: boolean }
  | { status: "conflict"; cloudRev: number; localRev: number; cloudSavedAt: number; cloudDev: string }
  | { status: "failed"; error: string };

export function checksum(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16) + "." + s.length;
}

export const newSession = (): string => Math.random().toString(36).slice(2, 8);

/** Upgrade older manifests to the current shape. Never discards what it does not understand. */
export function migrateManifest(raw: unknown): Manifest | null {
  if (!raw || typeof raw !== "object") return null;
  const m = { ...(raw as Record<string, unknown>) };
  if (m["fmt"] !== "dimensius-save") return null;
  const v = Number(m["saveVersion"] ?? 1);
  if (v > SAVE_VERSION) throw new SaveCorrupt("this save was made by a newer version of the game");
  // (future) if (v < 2) { ...convert fields... }
  m["saveVersion"] = SAVE_VERSION;
  if (!Array.isArray(m["checkpoints"])) m["checkpoints"] = [];
  if (!Array.isArray(m["charNames"])) m["charNames"] = [];
  return m as unknown as Manifest;
}

export class SaveManager {
  session = newSession();
  baseRev = 0; // the cloud revision this device's state descends from
  lastBytes = 0;
  lastSavedAt = 0;

  constructor(public adapter: StorageAdapter, public dev: string) {}

  mainKey = (slot: number) => `w${slot}-main`;
  partKey = (slot: number, side: string, dev: string, part: string) => `w${slot}-${side}${dev}-${part}`;
  charKey = (slot: number, id: string) => `w${slot}-char-${id}`;

  async readManifest(slot: number): Promise<{ manifest: Manifest | null; version: number }> {
    const r = await this.adapter.getV(this.mainKey(slot));
    return { manifest: migrateManifest(r.value), version: r.version };
  }

  async listSlots(): Promise<(SlotInfo | null)[]> {
    const out: (SlotInfo | null)[] = [];
    for (const slot of SLOTS) {
      try { const { manifest } = await this.readManifest(slot); out.push(manifest ? { slot, manifest } : null); } catch { out.push(null); }
    }
    return out;
  }

  private async readSide(slot: number, ref: { side: string; dev: string }): Promise<{ manifest: Manifest; parts: Record<string, string>; profiles: Record<string, CharacterProfile> }> {
    const mv = await this.adapter.getV(this.partKey(slot, ref.side, ref.dev, "m"));
    const manifest = migrateManifest(mv.value);
    if (!manifest) throw new SaveCorrupt("missing save index");
    return this.readParts(slot, manifest, ref.side, ref.dev);
  }

  private async readParts(slot: number, manifest: Manifest, side: string, dev: string) {
    const parts: Record<string, string> = {};
    const names: string[] = ["l", ...manifest.chars.map((c) => "p-" + c)];
    for (let i = 0; i < (manifest.parts["w"] ?? 0); i++) names.push("w" + i);
    for (let i = 0; i < (manifest.parts["d"] ?? 0); i++) names.push("d" + i);
    for (let i = 0; i < (manifest.parts["c"] ?? 0); i++) names.push("c" + i);
    for (const n of names) {
      const r = await this.adapter.getV(this.partKey(slot, side, dev, n));
      if (typeof r.value !== "string") throw new SaveCorrupt(`save part ${n} is missing`);
      if (manifest.sums[n] !== checksum(r.value)) throw new SaveCorrupt(`save part ${n} failed its integrity check`);
      parts[n] = r.value;
    }
    const profiles: Record<string, CharacterProfile> = {};
    for (const id of manifest.chars) {
      const r = await this.adapter.getV(this.charKey(slot, id));
      if (!r.value || typeof r.value !== "object") throw new SaveCorrupt(`character ${id} is missing`);
      profiles[id] = r.value as CharacterProfile;
    }
    return { manifest, parts, profiles };
  }

  /** Load the primary (cloud) copy. If it is damaged, nothing is overwritten: the caller may offer checkpoints. */
  async load(slot: number, onProgress?: (p: number) => void): Promise<{ world: World; manifest: Manifest }> {
    const { manifest } = await this.readManifest(slot);
    if (!manifest) throw new SaveCorrupt("no save in this slot");
    const { parts, profiles } = await this.readParts(slot, manifest, manifest.side, manifest.dev);
    const world = await deserializeWorld(manifest, parts, profiles, onProgress);
    this.baseRev = manifest.rev;
    this.lastBytes = manifest.bytes;
    return { world, manifest };
  }

  /** Load an older checkpoint (becomes the new state only when the player saves it). */
  async loadCheckpoint(slot: number, ref: CheckpointRef, onProgress?: (p: number) => void): Promise<{ world: World; manifest: Manifest }> {
    const { manifest, parts, profiles } = await this.readSide(slot, ref);
    const world = await deserializeWorld(manifest, parts, profiles, onProgress);
    const cur = (await this.readManifest(slot)).manifest;
    this.baseRev = cur?.rev ?? 0; // saving it later is a conscious overwrite (revision keeps climbing)
    return { world, manifest };
  }

  /** Save. `force` is used only after the player chose "keep this device's version" in a conflict. */
  async save(world: World, slot: number, force = false): Promise<SaveResult> {
    try {
      const snap = serializeWorld(world); // immutable snapshot taken synchronously
      const cur = await this.readManifest(slot);
      const cm = cur.manifest;
      if (cm) {
        const ours = cm.writer === this.session && cm.rev >= this.baseRev; // our own earlier write whose reply was lost
        if (cm.worldId !== world.worldId && !force) return { status: "conflict", cloudRev: cm.rev, localRev: this.baseRev, cloudSavedAt: cm.savedAt, cloudDev: cm.dev };
        if (cm.rev !== this.baseRev && !ours && !force) return { status: "conflict", cloudRev: cm.rev, localRev: this.baseRev, cloudSavedAt: cm.savedAt, cloudDev: cm.dev };
      }
      const rev = Math.max(cm?.rev ?? 0, this.baseRev) + 1;
      const side = SIDES[rev % 3]!;
      const names: string[] = [];
      const sums: Record<string, string> = {};
      let bytes = 0;
      const counts: Record<string, number> = { d: 0, c: 0, w: 0 };
      for (const [n, text] of Object.entries(snap.parts)) {
        sums[n] = checksum(text);
        bytes += text.length;
        names.push(n);
        if (/^d\d+$/.test(n)) counts["d"]!++;
        if (/^c\d+$/.test(n)) counts["c"]!++;
        if (/^w\d+$/.test(n)) counts["w"]!++;
      }
      let cps: CheckpointRef[] = [];
      if (cm) cps.push({ rev: cm.rev, side: cm.side, dev: cm.dev, savedAt: cm.savedAt }, ...cm.checkpoints);
      cps = cps.filter((c) => !(c.dev === this.dev && c.side === side)).slice(0, 2);
      const manifest: Manifest = {
        fmt: "dimensius-save", saveVersion: SAVE_VERSION, worldId: world.worldId, seed: world.seed, genVersion: world.genVersion, createdAt: world.createdAt,
        rev, baseRev: this.baseRev, writer: this.session, dev: this.dev, side, savedAt: Date.now(),
        chars: snap.meta.chars, charNames: snap.meta.chars.map((c) => snap.profiles[c]?.name ?? "?"),
        parts: { l: 1, d: counts["d"]!, c: counts["c"]!, w: counts["w"]! }, sums, bytes, checkpoints: cps, discovered: snap.meta.discovered, modChunks: snap.meta.modChunks,
      };
      for (const t of Object.values(snap.parts)) if (t.length > 200_000) throw new Error("a save part is too large");
      // 1) character identities (small, independent of the world's revision)
      for (const [id, p] of Object.entries(snap.profiles)) await this.adapter.set(this.charKey(slot, id), p);
      // 2) all parts + side index into the side the main save does NOT point at yet
      for (const n of names) await this.adapter.set(this.partKey(slot, side, this.dev, n), snap.parts[n]!);
      await this.adapter.set(this.partKey(slot, side, this.dev, "m"), manifest);
      // 3) the main save last: it flips the game to the new side in one step (or not at all)
      const res = this.adapter.supportsVersions && cm !== null
        ? await this.adapter.set(this.mainKey(slot), manifest, { ifVersion: cur.version })
        : await this.adapter.set(this.mainKey(slot), manifest, this.adapter.supportsVersions ? { ifVersion: 0 } : undefined);
      this.baseRev = rev;
      this.lastBytes = bytes;
      this.lastSavedAt = Date.now();
      return { status: "saved", rev, bytes, offline: res.offline };
    } catch (e) {
      if (e instanceof VersionConflict) {
        const cur = await this.readManifest(slot).catch(() => ({ manifest: null as Manifest | null, version: 0 }));
        return { status: "conflict", cloudRev: cur.manifest?.rev ?? 0, localRev: this.baseRev, cloudSavedAt: cur.manifest?.savedAt ?? 0, cloudDev: cur.manifest?.dev ?? "?" };
      }
      return { status: "failed", error: e instanceof Error ? e.message : String(e) };
    }
  }

  /** Everything needed to restore a slot as one downloadable file. */
  async exportBundle(slot: number): Promise<string> {
    const { manifest } = await this.readManifest(slot);
    if (!manifest) throw new Error("nothing saved in this slot yet");
    const { parts, profiles } = await this.readParts(slot, manifest, manifest.side, manifest.dev);
    return JSON.stringify({ fmt: "dimensius-backup", manifest, parts, profiles });
  }

  async importBundle(json: string, onProgress?: (p: number) => void): Promise<World> {
    let b: { fmt?: string; manifest?: unknown; parts?: Record<string, string>; profiles?: Record<string, CharacterProfile> };
    try { b = JSON.parse(json); } catch { throw new SaveCorrupt("that file is not a Dimensius backup"); }
    if (b.fmt !== "dimensius-backup" || !b.parts || !b.profiles) throw new SaveCorrupt("that file is not a Dimensius backup");
    const manifest = migrateManifest(b.manifest);
    if (!manifest) throw new SaveCorrupt("unreadable backup");
    for (const [n, t] of Object.entries(b.parts)) if (manifest.sums[n] !== checksum(t)) throw new SaveCorrupt(`backup part ${n} failed its integrity check`);
    return deserializeWorld(manifest, b.parts, b.profiles, onProgress);
  }
}

export interface KeyValueLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function deviceTag(kv?: KeyValueLike): string {
  try {
    if (kv) {
      let t = kv.getItem("dim-device");
      if (!t) { t = Math.random().toString(36).slice(2, 6); kv.setItem("dim-device", t); }
      return t;
    }
  } catch { /* fall through */ }
  return "xx" + Math.random().toString(36).slice(2, 4);
}
