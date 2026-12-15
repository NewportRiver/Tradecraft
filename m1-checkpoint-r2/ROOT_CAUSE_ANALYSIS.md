# Root Cause Analysis

1. `package.json` ran `esbuild server.ts --bundle --platform=node --outfile=dist/server.cjs --format=cjs`.
2. The command reached `/node_modules/@esbuild/android-arm64/bin/esbuild` unchanged; npm and shell argument expansion were verified not to add entry points.
3. The Android ARM64 esbuild CLI rejected the single-entry `outfile` invocation with `Must use "outdir" when there are multiple input files`.
4. The programmatic API accepted the same single entry point and produced `dist/server.cjs`, proving the correction is configuration/API-path specific rather than a server-source or multi-entry condition.
5. The first programmatic bundle included Vite and failed at startup because Vite resolves package-relative metadata using `import.meta.url`; externalizing `vite` preserved the installed runtime dependency and produced a working server.

The final root cause is the fragile esbuild CLI invocation path on this installed platform/runtime combination, followed by an independent bundling incompatibility when Vite was embedded. Both were reproduced and corrected without changing server behavior or entry points.
