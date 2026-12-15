// Browser localStorage adapter isolated outside pure simulation-core.
import { StorageAdapter, VersionConflict, Versioned, SetOpts } from "../persist/storage";

/** Browser fallback when the Tesana play SDK is not on the page (plain local testing). */
export class LocalAdapter implements StorageAdapter {
  readonly name = "local";
  readonly supportsVersions = true;

  async getV(key: string): Promise<Versioned> {
    try {
      const raw = localStorage.getItem("dim:" + key);
      if (!raw) return { value: null, version: 0 };
      const o = JSON.parse(raw) as { v: number; value: unknown };
      return { value: o.value, version: o.v };
    } catch {
      return { value: null, version: 0 };
    }
  }

  async set(key: string, value: unknown, opts?: SetOpts): Promise<{ offline?: boolean }> {
    const cur = await this.getV(key);
    if (opts?.ifVersion !== undefined && cur.version !== opts.ifVersion) throw new VersionConflict();
    localStorage.setItem("dim:" + key, JSON.stringify({ v: cur.version + 1, value }));
    return {};
  }
}

export function browserDeviceTag(): string {
  try {
    let t = localStorage.getItem("dim-device");
    if (!t) {
      t = Math.random().toString(36).slice(2, 6);
      localStorage.setItem("dim-device", t);
    }
    return t;
  } catch {
    return "xx" + Math.random().toString(36).slice(2, 4);
  }
}
