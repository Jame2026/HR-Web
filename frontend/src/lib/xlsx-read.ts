import type { WorkBook, WorkSheet } from "./xlsx";
import { parseZipEntries } from "./xlsx-zip";

function letterToCol(letters: string): number {
  let col = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    col = col * 26 + (upper.charCodeAt(i) - 64);
  }
  return col - 1;
}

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

function parseSharedStrings(ssEntry: Uint8Array | undefined): string[] {
  const sharedStrings: string[] = [];


  if (ssEntry) {
    const ssXml = new TextDecoder("utf-8").decode(ssEntry);
    const siRegex = /<si>(.*?)<\/si>/gs;
    let siMatch;
    while ((siMatch = siRegex.exec(ssXml)) !== null) {
      const siInner = siMatch[1];
      const tRegex = /<t[^>]*>(.*?)<\/t>/gs;
      let tMatch;
      let textVal = "";
      while ((tMatch = tRegex.exec(siInner)) !== null) {
        textVal += tMatch[1]
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'");
      }
      sharedStrings.push(textVal);
    }
  }

  return sharedStrings;
}

function parseCell(cellMatch: RegExpExecArray, sharedStrings: string[]): { colIdx: number; val: any } {
  const colLetters = cellMatch[1];
  const colIdx = letterToCol(colLetters);
  const cellType = cellMatch[3];
  const inlineText = cellMatch[4];
  const vText = cellMatch[5];

  let val: any = "";
  if (inlineText !== undefined) {
    val = inlineText
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'");
  } else if (vText !== undefined) {
    if (cellType === "s") {
      const sIdx = parseInt(vText, 10);
      val = sharedStrings[sIdx] ?? "";
    } else {
      val = vText;
    }
  }
  return { colIdx, val };
}

function parseWorksheet(sheetXml: string, sharedStrings: string[]): any[][] {
  const rows: any[][] = [];
  const rowRegex = /<row[^>]*r="(\d+)"[^>]*>(.*?)<\/row>/gs;
  let rowMatch;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowIdx = parseInt(rowMatch[1], 10) - 1;
    const rowContent = rowMatch[2];
    const cellRegex = /<c\s+r="([A-Z]+)(\d+)"(?:\s+s="[^"]*")?(?:\s+t="([^"]*)")?[^>]*>(?:<is><t>([\s\S]*?)<\/t><\/is>|<v>([\s\S]*?)<\/v>)?<\/c>/g;
    let cellMatch;

    if (!rows[rowIdx]) rows[rowIdx] = [];

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const { colIdx, val } = parseCell(cellMatch, sharedStrings);
      rows[rowIdx][colIdx] = val;
    }
  }

  const dense: any[][] = [];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || [];
    const cleanRow: any[] = [];
    for (let c = 0; c < row.length; c++) {
      cleanRow.push(row[c] !== undefined ? row[c] : "");
    }
    dense.push(cleanRow);
  }

  return dense;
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

