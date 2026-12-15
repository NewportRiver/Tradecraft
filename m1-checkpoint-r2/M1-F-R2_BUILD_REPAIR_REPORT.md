# M1-F-R2 Build Repair Report

Status: M1 certification gates passed on the corrected R2 source, subject to the final Git checkpoint verification.

The R1 failure was reproduced exactly after clean installation. The shell command itself was passed correctly by npm and directly to the Android ARM64 esbuild binary. It failed with `Must use "outdir" when there are multiple input files`; this was not caused by shell glob expansion or multiple declared entry points. The command had one entry point: `server.ts`.

The bounded correction replaces the fragile CLI invocation with `scripts/build-server.mjs`, using the esbuild programmatic API and the same entry point, bundle mode, Node platform, CommonJS format, and output path. `vite` is externalized because bundling Vite's runtime into the server artifact caused a separate reproducible `ERR_INVALID_URL` for Vite's package-relative metadata URL. Externalizing it preserves the runtime dependency and allows the built server to load Vite from the installed package.

Changed files:
- `package.json`: build script now invokes `node scripts/build-server.mjs`.
- `scripts/build-server.mjs`: new minimal esbuild build configuration.

No simulation, gameplay, dependency version, lockfile, Firebase, Firestore, or production infrastructure changes were made.

Clean-room results: npm ci, both TypeScript checks, lint, all 15 tests, frontend build, server bundle, and server syntax check passed. The server started without production credentials and returned HTTP 200 for `/` and `/api/health`. Browser and physical Android gameplay were not tested.
