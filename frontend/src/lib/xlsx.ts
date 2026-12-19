import { downloadXlsx, generateXlsxBuffer } from "./xlsx-write";
import { read } from "./xlsx-read";

export { downloadXlsx, generateXlsxBuffer, read };

export interface WorkSheet {
  name?: string;
  data: any[][];
  cols?: { wch?: number }[];
  "!cols"?: { wch?: number }[];
  "!wrapText"?: boolean;
  "!autoRowHeight"?: boolean;
  "!freezeRows"?: number;
  "!autoFilter"?: boolean;
  [key: string]: any;
}

export interface WorkBook {
  SheetNames: string[];
  Sheets: Record<string, WorkSheet>;
}

export const utils = {
  book_new: (): WorkBook => ({
    SheetNames: [],
    Sheets: {},
  }),

  aoa_to_sheet: (aoa: any[][]): WorkSheet => ({
    data: aoa || [],
    cols: aoa && aoa.length > 0 ? aoa[0].map((c) => ({ wch: Math.max(String(c ?? "").length + 3, 12) })) : [],
  }),

  json_to_sheet: (jsonData: Record<string, any>[]): WorkSheet => {
    if (!jsonData || jsonData.length === 0) return { data: [] };
    const headers = Object.keys(jsonData[0]);
    const rows = jsonData.map((row) => headers.map((k) => row[k] ?? ""));
    return {
      data: [headers, ...rows],
      cols: headers.map((h) => ({ wch: Math.max(h.length + 3, 14) })),
      "!cols": headers.map((h) => ({ wch: Math.max(h.length + 3, 14) })),
    };
  },

  book_append_sheet: (wb: WorkBook, ws: WorkSheet, name = "Sheet1"): void => {
    const cleanName = name.replace(/[\[\]:*?/\\]/g, "").slice(0, 31) || `Sheet${wb.SheetNames.length + 1}`;
    ws.name = cleanName;
    if (!wb.SheetNames.includes(cleanName)) {
      wb.SheetNames.push(cleanName);
    }
    wb.Sheets[cleanName] = ws;
  },

  sheet_to_json: (ws: WorkSheet, _opts?: any): any[] => {
    if (!ws || !ws.data || ws.data.length < 2) return [];
    const headers = ws.data[0].map((h) => String(h ?? "").trim());
    const rows = ws.data.slice(1);
    return rows
      .filter((r) => r.some((cell) => cell !== undefined && cell !== null && String(cell).trim() !== ""))
      .map((r) => {
        const obj: Record<string, any> = {};
        headers.forEach((h, i) => {
          obj[h] = r[i] !== undefined ? r[i] : "";
        });
        return obj;
      });
  },
};

export const writeFile = downloadXlsx;
export const write = (wb: WorkBook) => generateXlsxBuffer(wb);

export default {
  utils,
  writeFile,
  write,
  generateXlsxBuffer,
  downloadXlsx,
  read,
};
