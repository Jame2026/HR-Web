import { escapeHtml, openPrintWindow } from "@/lib/printWindow";

export const metrics = [
  ["opening", "Total Beginning Active This month"],
  ["closing", "Total Ending Active This month"],
  ["joins", "Total New Join"],
  ["exits", "Total Exit"],
  ["incoming", "Total Transfer in"],
  ["outgoing", "Total Transfer out"],
  ["average", "Average Headcount"],
  ["rate", "Turnover Rate"],
] as const;

type Metric = typeof metrics[number][0];
export type Entry = { name: string | null; date: string; exitType?: string };
type Column = { id: string; name: string; missing: number } & Record<Exclude<Metric, "average" | "rate">, Entry[]>;
export type Report = { month: string; through: string; columns: Column[] };

export function cell(columns: Column[], key: Metric) {
  if (key === "average" || key === "rate") {
    const average = columns.reduce((sum, c) => sum + c.opening.length + c.closing.length, 0) / 2;
    const exits = columns.reduce((sum, c) => sum + c.exits.length, 0);
    return { value: key === "average" ? average : average ? (100 * exits / average).toFixed(2) + "%" : "N/A", entries: [] as Entry[] };
  }
  const entries = columns.flatMap(c => c[key]);
  return { value: entries.length, entries };
}

type Matrix = (string | number)[][];
export async function excel(matrix: Matrix, month: string) {
  const { utils, writeFile } = await import("@/lib/xlsx");
  const book = utils.book_new();
  const sheet = utils.aoa_to_sheet(matrix);
  sheet["!cols"] = matrix[1].map((name, i) => ({ wch: i ? Math.max(16, String(name).length + 4) : 42 }));
  utils.book_append_sheet(book, sheet, month);
  writeFile(book, "Turnover-" + month + ".xlsx");
}

export function print(matrix: Matrix) {
  return openPrintWindow(`<!doctype html><meta charset="utf-8"><title>${escapeHtml(matrix[0][0])}</title>
    <style>@page{size:landscape}table{border-collapse:collapse;width:100%;font-size:12px}
    td{border:1px solid #abbac2;padding:7px;text-align:right;overflow-wrap:anywhere}
    td:first-child{text-align:left}tr:first-child,tr:last-child,td:last-child{font-weight:bold;background:#edf4fa}</style>
    <h2>${escapeHtml(matrix[0][0])}</h2><table>${matrix.slice(1).map(row =>
      "<tr>" + row.map(v => "<td>" + escapeHtml(v) + "</td>").join("") + "</tr>").join("")}</table>`);
}
