import { useUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { SYSTEM_FIELDS, type ColumnMappingState } from "./types";
import { FULL_FORM_FIELDS } from "./fullFormColumns";
import { cleanKey, parseExcelDate } from "./fieldNormalizer";

interface ImportColumnMapperProps {
  detectedHeaders: string[];
  sampleValues: Record<string, string>;
  mapping: ColumnMappingState;
  onUpdateMapping: (fieldKey: string, headerName: string) => void;
  onResetAutoMatch: () => void;
}

export const ImportColumnMapper = memo(function ImportColumnMapper({ detectedHeaders, sampleValues, mapping, onUpdateMapping, onResetAutoMatch }: ImportColumnMapperProps) {
  const $ui = useUiText();
  const [section, setSection] = useState("All sections");
  const [query, setQuery] = useState("");
  const [onlyUnmapped, setOnlyUnmapped] = useState(false);
  const fullForm = detectedHeaders.some(header => cleanKey(header.split(" / ")[0]) === "employeeinfo");
  const fields = fullForm ? FULL_FORM_FIELDS : SYSTEM_FIELDS.map(field => ({ ...field, reference: false }));
  const sections = [...new Set(fields.map(field => field.category))];
  const dataFields = fields.filter(field => !field.reference);
  const matched = dataFields.filter(field => mapping[field.key]).length;
  const visible = fields.filter(field => (section === "All sections" || field.category === section)
    && (!onlyUnmapped || (!field.reference && !mapping[field.key]))
    && (field.label + " " + field.category).toLowerCase().includes(query.toLowerCase()));
  const unrecognized = detectedHeaders.filter(header => !Object.values(mapping).includes(header));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-semibold text-foreground">{$ui("Review your column matches")}</h4>
          <p className="mt-1 text-xs text-muted-foreground">{$ui("Check each section before continuing. Skipped fields will not be imported.")}</p>
        </div>
        <button type="button" onClick={onResetAutoMatch} className="inline-flex items-center gap-2 rounded-lg border border-input bg-white px-3 py-2 text-xs font-medium hover:bg-muted">
          <i className="ri-refresh-line" />{$ui("Reset matches")}
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[[detectedHeaders.length, "File columns"], [sections.length, "Sections"], [matched, "Fields matched"], [dataFields.length - matched, "Fields skipped"]].map(([value, label]) => (
          <div key={label} className="rounded-xl border border-border bg-slate-50/70 px-4 py-3 dark:bg-muted">
            <div className="text-xl font-semibold text-foreground">{value}</div><div className="mt-1 text-xs text-muted-foreground">{$ui(String(label))}</div>
          </div>
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-3">
          <label className="flex min-w-48 flex-1 items-center gap-2 rounded-lg border border-input px-3 py-2 sm:max-w-sm">
            <i className="ri-search-line text-muted-foreground" /><input aria-label={$ui("Search fields or sections")} value={query} onChange={event => setQuery(event.target.value)} placeholder={$ui("Search fields or sections...")} className="w-full bg-transparent text-xs outline-none" />
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={onlyUnmapped} onChange={event => setOnlyUnmapped(event.target.checked)} />{$ui("Show skipped fields")}</label>
        </div>
        <div className="flex min-h-0 flex-col md:flex-row">
          <nav aria-label={$ui("Import sections")} className="flex shrink-0 gap-1 overflow-auto border-b border-border bg-slate-50/60 p-2 md:max-h-[43vh] md:w-60 md:flex-col md:border-b-0 md:border-r dark:bg-muted">
            {["All sections", ...sections].map(name => {
              const group = name === "All sections" ? dataFields : dataFields.filter(field => field.category === name);
              const count = group.filter(field => mapping[field.key]).length;
              return <button key={name} type="button" onClick={() => setSection(name)} aria-pressed={section === name} className={"flex shrink-0 items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-xs transition-colors " + (section === name ? "bg-primary/10 font-semibold text-primary" : "text-muted-foreground hover:bg-muted")}><span className="capitalize">{$ui(name.toLowerCase())}</span><span className="shrink-0 text-[10px] tabular-nums">{count}/{group.length}</span></button>;
            })}
          </nav>
          <div className="max-h-[43vh] min-h-64 flex-1 overflow-auto">
            <table className="w-full min-w-[650px] text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50 text-muted-foreground"><tr><th className="w-[31%] border-b border-border px-4 py-3 font-medium">{$ui("Employee field")}</th><th className="w-[43%] border-b border-border px-4 py-3 font-medium">{$ui("Spreadsheet column")}</th><th className="border-b border-border px-4 py-3 font-medium">{$ui("Sample value")}</th></tr></thead>
              <tbody className="divide-y divide-border">
                {visible.map(field => {
                  const selected = mapping[field.key] || "";
                  const rawSample = sampleValues[selected] || "";
                  const sample = /date/i.test(field.label) ? parseExcelDate(rawSample) || rawSample : rawSample;
                  const options = fullForm ? detectedHeaders.filter(header => cleanKey(header.split(" / ")[0]) === cleanKey(field.category)) : detectedHeaders;
                  return <tr key={field.key} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3"><div className="font-medium text-foreground">{$ui(field.label)}{field.required && <span className="ml-1 text-rose-600">*</span>}</div><div className="mt-1 text-[10px] capitalize text-muted-foreground">{$ui(field.category.toLowerCase())}</div></td>
                    <td className="px-4 py-3">{field.reference ? <span className="text-muted-foreground">{$ui("Row reference - used to group related records")}</span> : <select aria-label={field.category + " / " + field.label} value={selected} onWheel={event => event.currentTarget.blur()} onChange={event => onUpdateMapping(field.key, event.target.value)} className={"h-9 w-full rounded-lg border bg-white px-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 " + (selected ? "border-input" : "border-amber-300")}><option value="">{$ui("Skip this field")}</option>{options.map(header => <option key={header} value={header}>{fullForm ? header.split(" / ").slice(1).join(" / ") : header}</option>)}</select>}</td>
                    <td className="max-w-48 px-4 py-3"><div title={sample} className="truncate text-foreground">{selected ? sample || "—" : $ui("Skipped")}</div></td>
                  </tr>;
                })}
                {visible.length === 0 && <tr><td colSpan={3} className="p-12 text-center text-muted-foreground">{$ui("No fields match these filters.")}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-slate-50/60 px-4 py-2.5 text-[11px] text-muted-foreground"><span>{visible.length} {$ui("fields shown")} · {matched}/{dataFields.length} {$ui("data fields matched")}</span><span>{fullForm ? $ui("No. is a row reference; related records stay together.") : $ui("Match columns to employee fields.")}</span></div>
      </div>
      {unrecognized.length > 0 && <details className="rounded-lg border border-amber-200 bg-amber-50/50 px-3 py-2 text-xs"><summary className="cursor-pointer text-amber-900">{unrecognized.length} {$ui("file columns are not selected")}</summary><ul className="mt-2 space-y-1 text-muted-foreground">{unrecognized.map(header => <li key={header}>{header}</li>)}</ul></details>}
    </div>
  );
});
