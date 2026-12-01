/**
 * CI secret scan: fails if any pattern that looks like a committed secret
 * appears in engine/, apps/, or mcp/.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["engine", "apps", "mcp"];
const PATTERNS = [
  /api_key/i,
  /API_KEY/,
  /Bearer /,
  /sk-[A-Za-z0-9]/,
  /-----BEGIN/,
];

const EXCLUDE = new Set(["node_modules", "dist", ".git"]);

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    if (EXCLUDE.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      walk(full, files);
    } else if (/\.(ts|js|mjs|json|html|toml|md)$/.test(name)) {
      files.push(full);
    }
  }
  return files;
}

let hits = 0;
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const text = readFileSync(file, "utf8");
    for (const p of PATTERNS) {
      const m = p.exec(text);
      if (m) {
        console.error(`SECRET PATTERN ${p} found in ${file}: ...${m[0]}...`);
        hits++;
      }
    }
  }
}

if (hits > 0) {
  console.error(`Secret scan failed: ${hits} match(es).`);
  process.exit(1);
}
console.log("Secret scan passed: no hardcoded secrets found.");
