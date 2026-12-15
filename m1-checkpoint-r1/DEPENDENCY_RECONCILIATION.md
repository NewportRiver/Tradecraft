# Dependency Reconciliation — M1-F-R1

Root cause: `package.json` declared `vitest: ^5.1.2`, but the supplied npm lockfile root was named `react-example` and had no Vitest root declaration or resolved Vitest dependency graph. The lockfile also contained stale/incompatible resolutions, including `picomatch 4.0.3`, `tinyglobby 0.2.15`, and an older `@jridgewell/sourcemap-codec` than required by the declared graph.

Repair method: `npm install --package-lock-only --ignore-scripts --no-audit --no-fund`, using the received package.json and configured npm registry. This updated only package-lock.json; package.json and source algorithms were not changed. The corrected lockfile is npm lockfileVersion 3 and names the project `tradecraft`.

Vitest is now resolved as 5.1.2 with its complete dependency graph. The simulation package has no runtime or development dependencies. `bun.lock` remains a separate Bun lockfile generated for the same root dependency declarations; npm/package-lock.json is authoritative for this M1 export and clean-room procedure.

No unrelated dependency upgrades or audit fixes were performed. The corrected lockfile changes are preserved in the export. The clean npm install succeeded after a transient first `npm ci` ECONNRESET; the retry used the same corrected lockfile and npm ci removed/recreated dependencies.

Compatibility note: `npm test`, both TypeScript checks, and lint passed. `npm run build` completed the Vite frontend build but failed in the existing esbuild server bundle command on Android/Termux with `Must use "outdir" when there are multiple input files`; no build script or source change was made to bypass this.
