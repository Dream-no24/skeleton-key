/**
 * Production build for the Medicaid work app.
 * Bundles src/main.ts with esbuild (code-splitting keeps pdf-lib out of the
 * initial chunk), then copies public/ (which sets window.__SAMPLE_MODE__ for
 * the public demo), the bundled samples, and the LA form template into dist/.
 */
import { build } from "esbuild";
import { copyFile, cp, mkdir, rm } from "node:fs/promises";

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
  logLevel: "info",
});

await cp("apps/medicaid-work/public", DIST, { recursive: true });
await mkdir(`${DIST}/assets`, { recursive: true });
await copyFile("apps/shared/skeleton-key.css", `${DIST}/assets/skeleton-key.css`);
await cp("samples", `${DIST}/samples`, { recursive: true });

// The official LA verification form, filled in-browser with pdf-lib.
await mkdir(`${DIST}/forms`, { recursive: true });
await copyFile(
  "docs/sources/la-verification-form.pdf",
  `${DIST}/forms/la-verification-form.pdf`
);

console.log("Built", DIST);
