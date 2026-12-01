/**
 * Production build for the Medicaid work app.
 * Bundles src/main.ts with esbuild (code-splitting keeps pdf-lib out of the
 * initial chunk), then copies public/ and the bundled samples into dist/.
 */
import { build } from "esbuild";
import { cp, rm } from "node:fs/promises";

const DIST = "apps/medicaid-work/dist";

await rm(DIST, { recursive: true, force: true });

await build({
  entryPoints: ["apps/medicaid-work/src/main.ts"],
  bundle: true,
  minify: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  outdir: `${DIST}/assets`,
  // Public demo: sample documents only.
  define: { "globalThis.__SAMPLE_MODE__": "true" },
  logLevel: "info",
});

await cp("apps/medicaid-work/public", DIST, { recursive: true });
await cp("samples", `${DIST}/samples`, { recursive: true });

console.log("Built", DIST);
