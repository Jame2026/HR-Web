function decodeXml(value: string): string {
  return value.replace(/&#x([0-9a-f]+);|&#(\d+);|&(lt|gt|quot|apos|amp);/gi, (match, hex, decimal, named) => {
    if (hex || decimal) {
      const code = Number.parseInt(hex || decimal, hex ? 16 : 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ({ lt: "<", gt: ">", quot: '"', apos: "'", amp: "&" })[named.toLowerCase()] || match;
  });
}

function textNodes(xml: string): string {
  // Concatenate rich-text runs; formatting tags must never enter employee values.
  return [...xml.replace(/<rPh\b[^>]*>[\s\S]*?<\/rPh>/g, "").matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(match => decodeXml(match[1])).join("");
}

export function parseSharedStrings(entry?: Uint8Array): string[] {
  if (!entry) return [];
  return [...new TextDecoder().decode(entry).matchAll(/<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g)].map(match => textNodes(match[1] || ""));
}

export function parseWorksheet(xml: string, shared: string[]): unknown[][] {
  const rows: unknown[][] = [];
  for (const row of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const rowNumber = Number(row[1].match(/\br="(\d+)"/)?.[1] || rows.length + 1);
    const values: unknown[] = [];
    for (const cell of row[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const letters = cell[1].match(/\br="([A-Z]+)\d+"/)?.[1];
      if (!letters) continue;
      const column = [...letters].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1;
      const type = cell[1].match(/\bt="([^"]+)"/)?.[1];
      const body = cell[2] || "";
      const value = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)?.[1] || "";
      values[column] = type === "s" ? shared[Number(value)] ?? "" : type === "inlineStr" ? textNodes(body) : decodeXml(value);
    }
    rows[rowNumber - 1] = Array.from({ length: values.length }, (_, index) => values[index] ?? "");
  }
  return Array.from({ length: rows.length }, (_, index) => rows[index] || []);
}
