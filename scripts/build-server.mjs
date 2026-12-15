import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["server.ts"],
  bundle: true,
  platform: "node",
  outfile: "dist/server.cjs",
  format: "cjs",
  external: ["vite"],
});
