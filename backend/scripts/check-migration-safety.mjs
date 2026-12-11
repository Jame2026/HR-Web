
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(backendRoot, "prisma", "migrations");
const consolidatedFile = path.join(backendRoot, "prisma", "migration.sql");

function executableSql(sql) {
  return sql
    .replace(/\$(\w*)\$[\s\S]*?\$\1\$/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/--[^\n]*/g, " ")
    .replace(/'(?:[^']|'')*'/g, " '' ");
}

const BLOCKING = [
  { label: "DROP TABLE", pattern: /\bdrop\s+table\b/gi },
  { label: "DROP SCHEMA", pattern: /\bdrop\s+schema\b/gi },
  { label: "TRUNCATE", pattern: /\btruncate\b/gi },
  { label: "DROP DATABASE", pattern: /\bdrop\s+database\b/gi },
  { label: "DROP MATERIALIZED VIEW", pattern: /\bdrop\s+materialized\s+view\b/gi },
];

const REVIEW = [
  { label: "DROP COLUMN", pattern: /\bdrop\s+column\b/gi },
  { label: "RENAME", pattern: /\balter\s+table\s+[\s\S]{0,80}?\brename\b/gi },
  { label: "DELETE FROM", pattern: /\bdelete\s+from\b/gi },
];

function scan(label, sql, rules) {
  const found = [];
  for (const rule of rules) {
    const matches = sql.match(rule.pattern);
    if (matches) found.push({ source: label, rule: rule.label, count: matches.length });
  }
  return found;
}

const folders = fs
  .readdirSync(migrationsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const blocking = [];
const review = [];

for (const folder of folders) {
  const file = path.join(migrationsDir, folder, "migration.sql");
  if (!fs.existsSync(file)) {
    blocking.push({ source: folder, rule: "missing migration.sql", count: 1 });
    continue;
  }
  const sql = executableSql(fs.readFileSync(file, "utf8"));
  blocking.push(...scan(folder, sql, BLOCKING));
  review.push(...scan(folder, sql, REVIEW));
}

const CREATE_TABLE = /create\s+table\s+(?:if\s+not\s+exists\s+)?"?(?:public\.)?"?([a-z0-9_]+)"?/gi;

function tablesIn(sql) {
  return new Set([...sql.matchAll(CREATE_TABLE)].map((match) => match[1].toLowerCase()));
}

const tablesCreated = new Set();
for (const folder of folders) {
  const sql = fs.readFileSync(path.join(migrationsDir, folder, "migration.sql"), "utf8");
  for (const table of tablesIn(sql)) tablesCreated.add(table);
}

const outOfSync = [];
const stale = [];
if (!fs.existsSync(consolidatedFile)) {
  outOfSync.push("prisma/migration.sql does not exist");
} else {
  const consolidated = fs.readFileSync(consolidatedFile, "utf8").replace(/\r\n/g, "\n");
  const consolidatedTables = tablesIn(consolidated);
  for (const table of [...tablesCreated].sort()) {
    if (!consolidatedTables.has(table)) {
      outOfSync.push(`prisma/migration.sql never creates "${table}"`);
    }
  }

  for (const folder of folders) {
    if (!consolidated.includes(folder)) stale.push(folder);
  }
}

console.log(`migrations scanned ......... ${folders.length}`);
console.log(`distinct tables created .... ${tablesCreated.size}`);
console.log(`tables in migration.sql .... ${tablesCreated.size - outOfSync.length}`);
console.log("");

if (stale.length > 0) {
  console.log(`Migrations not named in prisma/migration.sql (${stale.length}):`);
  for (const folder of stale.slice(0, 10)) console.log(`  ${folder}`);
  if (stale.length > 10) console.log(`  ... and ${stale.length - 10} more`);
  console.log("  Regenerate the file so it covers the whole history.");
  console.log("");
}

if (review.length > 0) {
  const totals = new Map();
  for (const item of review) totals.set(item.rule, (totals.get(item.rule) ?? 0) + item.count);
  console.log("Data-affecting statements (reported, not blocking):");
  for (const [rule, count] of totals) console.log(`  ${rule.padEnd(14)} ${count}`);
  console.log("  These are de-duplication and clean-up steps; none removes a table.");
  console.log("");
}

const failures = [
  ...blocking.map((item) => `${item.source}: ${item.rule} x${item.count}`),
  ...outOfSync,
];

if (failures.length > 0) {
  console.error("FAIL - a migration can lose a table:");
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log("PASS - no migration drops a table, and the structure file is complete.");
