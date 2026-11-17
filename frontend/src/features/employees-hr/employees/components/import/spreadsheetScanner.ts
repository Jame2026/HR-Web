import { cleanKey } from "./fieldNormalizer";

export interface ImportColumn { key: string; label: string; section: string; index: number }

export function scanEmployeeGrid(grid: unknown[][]) {
  let headerIndex = 0;
  let bestScore = 0;
  for (let index = 0; index < Math.min(10, grid.length); index++) {
    const cells = (grid[index] || []).map(value => cleanKey(String(value ?? "")));
    const score = cells.filter(value => /^(employeeid|employeecode|fullname|fullnameen|firstname|lastname|gender|dateofbirth|department|division|nationality|disbursementbank|bankaccountnumber)$/.test(value)).length;
    if (score > bestScore) { bestScore = score; headerIndex = index; }
  }
  const labels = (grid[headerIndex] || []).map(value => String(value ?? "").trim());
  const grouped = headerIndex > 0 && labels.some(label => cleanKey(label) === "nssfregistered") && labels.some(label => cleanKey(label) === "fullnameen");
  const counts = new Map<string, number>();
  let section = "";
  const columns: ImportColumn[] = labels.map((label, index) => {
    if (grouped && grid[headerIndex - 1]?.[index]) section = String(grid[headerIndex - 1][index]).trim().replace(/\s+/g, " ");
    const columnSection = grouped && cleanKey(label) === "nssfregistered" ? "NSSF INFO" : section;
    const base = grouped ? `${columnSection} / ${label || `Column ${index + 1}`}` : label || `Column ${index + 1}`;
    const occurrence = (counts.get(base) || 0) + 1;
    counts.set(base, occurrence);
    return { key: occurrence === 1 ? base : `${base} (${occurrence})`, label, section: columnSection, index };
  });
  const rawRows = grid.slice(headerIndex + 1).flatMap((row, offset) => {
    if (!row.some(value => value != null && String(value).trim() !== "")) return [];
    const result: Record<string, unknown> = { __rowNumber: headerIndex + offset + 2, __columns: columns, __fullForm: grouped };
    columns.forEach(column => { result[column.key] = row[column.index] ?? ""; });
    return [result];
  });
  return { headers: columns.map(column => column.key), rawRows };
}
