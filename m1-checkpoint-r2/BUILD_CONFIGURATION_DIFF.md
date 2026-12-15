# Build Configuration Diff

```diff
- "build": "vite build && esbuild server.ts --bundle --platform=node --outfile=dist/server.cjs --format=cjs"
+ "build": "vite build && node scripts/build-server.mjs"
```

New `scripts/build-server.mjs`:

```js
import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["server.ts"],
  bundle: true,
  platform: "node",
  outfile: "dist/server.cjs",
  format: "cjs",
  external: ["vite"],
});
```

The output artifact remains `dist/server.cjs`; the server entry point remains `server.ts`; bundling, Node platform, and CommonJS format remain enabled. `vite` is an explicit runtime external, not disabled or replaced.
