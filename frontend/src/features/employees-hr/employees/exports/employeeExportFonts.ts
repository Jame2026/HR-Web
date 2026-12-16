export type EmployeeKhmerFont = "Khmer OS Battambang" | "Hanuman";

function isFontAvailable(font: string): boolean {
  if (typeof document === "undefined") return false;
  const context = document.createElement("canvas").getContext("2d");
  if (!context) return false;
  const sample = "កខគឃងចឆជឈញ 0123456789 ABCDEFGHIJ";
  return ["monospace", "serif", "sans-serif"].some(fallback => {
    context.font = `32px ${fallback}`;
    const baseline = context.measureText(sample).width;
    context.font = `32px "${font}", ${fallback}`;
    return Math.abs(context.measureText(sample).width - baseline) > 0.01;
  });
}

export function resolveEmployeeKhmerFont(hasFont = isFontAvailable): EmployeeKhmerFont {
  return hasFont("Khmer OS Battambang") ? "Khmer OS Battambang" : "Hanuman";
}

/** Keep Latin runs in DM Sans and give Khmer glyphs an explicit spreadsheet font. */
export function employeeExportTextRuns(value: string, khmerFont: EmployeeKhmerFont) {
  return (value.match(/[\u1780-\u17ff\u19e0-\u19ff]+|[^\u1780-\u17ff\u19e0-\u19ff]+/gu) || []).map(text => ({
    text,
    font: /[\u1780-\u17ff\u19e0-\u19ff]/u.test(text) ? khmerFont : "DM Sans",
  }));
}
