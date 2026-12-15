// Minimal universal JS runtime globals (present in ES2022 browsers, Node.js, Workers, Deno, Bun).
// Intentionally excludes DOM (window, document, localStorage, HTMLElement) and Node (process, fs, Buffer).

interface Crypto {
  getRandomValues<T extends ArrayBufferView>(array: T): T;
}

declare var crypto: Crypto | undefined;
declare var performance: { now(): number; memory?: { usedJSHeapSize: number } };
declare function setTimeout(callback: () => void, ms?: number): unknown;
