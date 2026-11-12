import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, relative } from "node:path";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const clientRoot = resolve(root, "frontend");
const sourceRoot = resolve(clientRoot, "src");
const routerFile = resolve(sourceRoot, "router", "config.tsx");
const failures = [];
const checks = [];

function pass(message) { checks.push(`PASS  ${message}`); }
function fail(message) { failures.push(message); checks.push(`FAIL  ${message}`); }

function resolveAliasImport(importPath) {
  const base = resolve(sourceRoot, importPath.replace(/^@\//, ""));
  const candidates = [base, `${base}.tsx`, `${base}.ts`, `${base}.jsx`, `${base}.js`, resolve(base, "index.tsx"), resolve(base, "index.ts")];
  return candidates.find((candidate) => existsSync(candidate));
}

if (!existsSync(routerFile)) {
  fail(`Router config is missing: ${relative(root, routerFile)}`);
} else {
  const routerSource = readFileSync(routerFile, "utf8");
  const imports = [...routerSource.matchAll(/lazy\(\(\) => import\(["']([^"']+)["']\)\)/g)];
  const paths = [...routerSource.matchAll(/path:\s*["']([^"']+)["']/g)].map((match) => match[1]);
  if (imports.length === 0) fail("No lazy route imports were found in the router config");
  else {
    for (const [, importPath] of imports) {
      if (!resolveAliasImport(importPath)) fail(`Route import cannot be resolved: ${importPath}`);
      else pass(`Route import resolves: ${importPath}`);
    }
    pass(`${imports.length} lazy route modules inspected`);
  }
  const duplicatePaths = paths.filter((path, index) => paths.indexOf(path) !== index);
  if (duplicatePaths.length > 0) fail(`Duplicate route paths found: ${[...new Set(duplicatePaths)].join(", ")}`);
  else pass(`${paths.length} route paths have unique declarations`);
}

const featureRoot = resolve(sourceRoot, "features");
const featureModules = [];
function collectFeaturePages(directory) {
  for (const entry of readdirSync(directory)) {
    const entryPath = resolve(directory, entry);
    if (statSync(entryPath).isDirectory()) collectFeaturePages(entryPath);
    else if (entry === "page.tsx") featureModules.push(relative(featureRoot, entryPath));
  }
}
if (!existsSync(featureRoot)) fail("Feature directory is missing: frontend/src/features");
else {
  collectFeaturePages(featureRoot);
  if (featureModules.length === 0) fail("No feature page modules were found");
  else pass(`${featureModules.length} feature page modules discovered`);
}

console.log("\nHRSystem module smoke test\n");
console.log(checks.join("\n"));
console.log(`\n${failures.length ? "FAILED" : "PASSED"}: ${checks.length} checks`);
if (failures.length > 0) process.exitCode = 1;
