/**
 * Bundle size gate: the initial page-load chunk (main.js) must stay under
 * 100 kB gzipped. The lazy form chunk (pdf-lib) is loaded only at Step 4
 * and is not part of the initial page load.
 */
import { gzipSync } from "node:zlib";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const dir = "apps/medicaid-work/dist/assets";
if (!existsSync(dir)) {
  console.error("No build found. Run `npm run build:app` first.");
  process.exit(1);
}

const files = readdirSync(dir).filter((f) => f.endsWith(".js"));
const entry = files.find((f) => f.startsWith("main"));
if (!entry) {
  console.error("Entry chunk main*.js not found in", dir);
  process.exit(1);
}

const LIMIT = 102400;
let failed = false;

for (const f of files) {
  const bytes = gzipSync(readFileSync(`${dir}/${f}`)).length;
  const isEntry = f === entry;
  console.log(
    `${f}: ${(bytes / 1024).toFixed(1)} kB gzipped${isEntry ? " (initial load)" : " (lazy)"}`
  );
  if (isEntry && bytes > LIMIT) failed = true;
}

if (failed) {
  console.error(`Initial bundle exceeds ${LIMIT} bytes gzipped.`);
  process.exit(1);
}
console.log("Size check passed.");
