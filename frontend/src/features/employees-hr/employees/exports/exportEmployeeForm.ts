import { withAppPrintFont } from "@/lib/appPrintFont";
import type { EmployeeFormState } from "../types";
import hanumanRegularUrl from "@fontsource/hanuman/files/hanuman-khmer-400-normal.woff2?url";
import hanumanBoldUrl from "@fontsource/hanuman/files/hanuman-khmer-700-normal.woff2?url";
import { getEmployeeFormExportSections, escapeEmployeeExportHtml } from "./employeeFormExportData";

const employeeName = (form: EmployeeFormState) =>
  form.full_name?.trim() || `${form.last_name || ""} ${form.first_name || ""}`.trim() || "Employee";

export function buildEmployeeFormPdfHtml(form: EmployeeFormState, generatedAt = new Date()): string {
  const escape = escapeEmployeeExportHtml;
  const title = `Employee Form - ${employeeName(form)}`;
  const fontStyles = `<style>
    @font-face{font-family:Hanuman;src:url("${escape(hanumanRegularUrl)}") format("woff2");font-weight:400;unicode-range:U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC}
    @font-face{font-family:Hanuman;src:url("${escape(hanumanBoldUrl)}") format("woff2");font-weight:600 900;unicode-range:U+1780-17FF,U+19E0-19FF,U+200C-200D,U+25CC}
    html body{font-family:'Aptos', 'Open Sans', Arial,Hanuman,sans-serif;line-height:1.7}
  </style>`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escape(title)}</title>${fontStyles}
    <style>@page{size:A4;margin:14mm}body{font:11px Arial,"Noto Sans Khmer",sans-serif;color:#0f172a}h1{font-size:20px;margin-bottom:6px}h2{font-size:14px;margin:22px 0 8px;padding:8px 10px;background:#e2e8f0;border-left:4px solid #334155;break-after:avoid}section{margin-top:18px}section:first-of-type{margin-top:12px}table{border-collapse:collapse;width:100%;table-layout:fixed}th,td{border:1px solid #cbd5e1;padding:7px;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}tbody th{width:38%;font-weight:600;background:#f8fafc}thead th{background:#f1f5f9;font-weight:700}tr{break-inside:avoid}thead{display:table-header-group}.generated{color:#64748b;font-size:10px}</style>
    </head><body><h1>${escape(title)}</h1><p class="generated">${escape(generatedAt.toLocaleString())}</p>${getEmployeeFormExportSections(form).map((section, index) => `<section><h2>${index + 1}. ${escape(section.title)}</h2><table><colgroup><col style="width:38%"><col style="width:62%"></colgroup><thead><tr><th>Field</th><th>Employee information</th></tr></thead><tbody>${section.rows.map((row) => `<tr><th scope="row">${escape(row.field)}</th><td>${escape(row.value)}</td></tr>`).join("")}</tbody></table></section>`).join("")}</body></html>`;
}

export function exportEmployeeFormPdf(form: EmployeeFormState): void {
  const title = `Employee Form - ${employeeName(form)}`;
  const iframe = document.createElement("iframe");
  iframe.title = title;
  iframe.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;border:0";
  document.body.appendChild(iframe);
  const printWindow = iframe.contentWindow;
  if (!printWindow) {
    iframe.remove();
    throw new Error("Unable to open print preview");
  }
  iframe.src = URL.createObjectURL(new Blob([withAppPrintFont(buildEmployeeFormPdfHtml(form))], { type: "text/html;charset=utf-8" }));
  printWindow.addEventListener("afterprint", () => iframe.remove(), { once: true });
  const printWhenReady = async () => {
    try {
      await printWindow.document.fonts.ready;
      printWindow.focus();
      printWindow.print();
    } finally {
      setTimeout(() => iframe.remove(), 60_000);
    }
  };
  setTimeout(() => { void printWhenReady(); }, 400);
}

export async function buildEmployeeFormWordDocument(form: EmployeeFormState, generatedAt = new Date()) {
  const sections = getEmployeeFormExportSections(form);
  const name = employeeName(form);
  const { Document, Paragraph, Table, TableRow, TableCell, WidthType, HeadingLevel, TextRun } = await import("docx");
  const sectionContent = sections.flatMap((section, index) => [
    new Paragraph({ text: `${index + 1}. ${section.title}`, heading: HeadingLevel.HEADING_2, keepNext: true, spacing: { before: 240, after: 120 }, shading: { fill: "E2E8F0" } }),
    new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, columnWidths: [3921, 6397], rows: [
      new TableRow({ tableHeader: true, children: ["Field", "Employee information"].map((text, column) => new TableCell({ width: { size: column === 0 ? 38 : 62, type: WidthType.PERCENTAGE }, shading: { fill: "F1F5F9" }, children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })] })) }),
      ...section.rows.map((row) => new TableRow({ cantSplit: true, children: [row.field, row.value].map((text, column) => new TableCell({ width: { size: column === 0 ? 38 : 62, type: WidthType.PERCENTAGE }, shading: column === 0 ? { fill: "F8FAFC" } : undefined, children: text.split(/\r?\n/).map((line) => new Paragraph(line)) })) })),
    ] }),
  ]);
  const font = { ascii: "Arial", hAnsi: "Arial", eastAsia: "Hanuman", cs: "Hanuman" };
  return new Document({ styles: { default: {
    document: { run: { font, size: 20, sizeComplexScript: 20 } },
    heading1: { run: { font } },
    heading2: { run: { font } },
  } }, sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 794, bottom: 794, left: 794, right: 794 } } },
    children: [
      new Paragraph({ text: `Employee Form - ${name}`, heading: HeadingLevel.HEADING_1 }),
      new Paragraph({ text: generatedAt.toLocaleString() }),
      ...sectionContent,
    ],
  }] });
}

export async function exportEmployeeFormWord(form: EmployeeFormState): Promise<void> {
  const { Packer } = await import("docx");
  const doc = await buildEmployeeFormWordDocument(form);
  const name = employeeName(form);
  const url = URL.createObjectURL(await Packer.toBlob(doc));
  const link = document.createElement("a");
  link.href = url;
  link.download = `Employee_Form_${name.replace(/[^\p{L}\p{N}_-]/gu, "_")}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
