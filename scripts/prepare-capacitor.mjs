import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const rootDir = process.cwd();
const distDir = join(rootDir, "dist");
const entries = [
  "index.html",
  "app.js",
  "styles.css",
  "manifest.json",
  "sw.js",
  "privacy.html",
  "support.html",
  "assets"
];

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const entry of entries) {
  const source = join(rootDir, entry);
  const target = join(distDir, entry);

  if (!existsSync(source)) {
    throw new Error(`Missing required entry: ${entry}`);
  }

  cpSync(source, target, { recursive: true });
}

const copied = readdirSync(distDir).sort();
console.log(`Prepared dist with: ${copied.join(", ")}`);
