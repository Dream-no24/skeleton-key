/**
 * Production build for the SNAP ABAWD app.
 * Bundles src/main.ts with esbuild, then copies public/ (the sample-mode flag,
 * _headers, index.html) and the bundled sample documents into dist/.
 */
import { build } from "esbuild";
import { copyFile, cp, rm } from "node:fs/promises";

const DIST = "apps/snap-abawd/dist";

await rm(DIST, { recursive: true, force: true });

await build({
  entryPoints: ["apps/snap-abawd/src/main.ts"],
  bundle: true,
  minify: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  outdir: `${DIST}/assets`,
  logLevel: "info",
});

await cp("apps/snap-abawd/public", DIST, { recursive: true });
await copyFile("apps/shared/skeleton-key.css", `${DIST}/assets/skeleton-key.css`);
await cp("samples", `${DIST}/samples`, { recursive: true });

console.log("Built", DIST);
