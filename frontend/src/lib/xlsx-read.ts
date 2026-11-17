import type { WorkBook, WorkSheet } from "./xlsx";
import { parseZipEntries } from "./xlsx-zip";
import { parseSharedStrings, parseWorksheet } from "./xlsx-xml";

function parseCsvText(text: string): any[][] {
  const clean = text.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines: any[][] = [];
  let curLine: string[] = [];
  let curCell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          curCell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        curCell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === "\t") {
      curLine.push(curCell.trim());
      curCell = "";
    } else if (ch === "\n") {
      curLine.push(curCell.trim());
      if (curLine.some((c) => c !== "")) lines.push(curLine);
      curLine = [];
      curCell = "";
    } else {
      curCell += ch;
    }
  }
  if (curCell || curLine.length > 0) {
    curLine.push(curCell.trim());
    if (curLine.some((c) => c !== "")) lines.push(curLine);
  }
  return lines;
}

export async function read(buffer: ArrayBuffer | Uint8Array, _options?: any): Promise<WorkBook> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    const text = new TextDecoder("utf-8").decode(bytes);
    const csvData = parseCsvText(text);
    return {
      SheetNames: ["Sheet1"],
      Sheets: {
        Sheet1: {
          data: csvData,
        },
      },
    };
  }

  const entries = await parseZipEntries(bytes);
  const sharedStrings = parseSharedStrings(entries["xl/sharedStrings.xml"]);

  const sheetEntries = Object.keys(entries).filter((k) => k.startsWith("xl/worksheets/sheet") && k.endsWith(".xml"));
  const sheetNames: string[] = [];
  const sheets: Record<string, WorkSheet> = {};

  for (let s = 0; s < sheetEntries.length; s++) {
    const entryKey = sheetEntries[s];
    const sheetName = `Sheet${s + 1}`;
    const sheetXml = new TextDecoder("utf-8").decode(entries[entryKey]);

    const dense = parseWorksheet(sheetXml, sharedStrings);

    sheetNames.push(sheetName);
    sheets[sheetName] = {
      data: dense,
      name: sheetName,
    };
  }

  if (sheetNames.length === 0) {
    sheetNames.push("Sheet1");
    sheets["Sheet1"] = { data: [] };
  }

  return {
    SheetNames: sheetNames,
    Sheets: sheets,
  };
}

