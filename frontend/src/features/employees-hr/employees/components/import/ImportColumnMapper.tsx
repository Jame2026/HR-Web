import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { SYSTEM_FIELDS, type ColumnMappingState, type SystemFieldCategory } from "./types";

interface ImportColumnMapperProps {
  detectedHeaders: string[];
  sampleValues: Record<string, string>;
  mapping: ColumnMappingState;
  onUpdateMapping: (fieldKey: string, headerName: string) => void;
  onResetAutoMatch: () => void;
}

const CATEGORIES: { id: SystemFieldCategory; label: string; icon: string }[] = [
  { id: "Personal Identity", label: "Personal", icon: "ri-user-line" },
  { id: "Organization & Workplace", label: "Organization", icon: "ri-building-line" },
  { id: "Terms & Schedule", label: "Terms & Schedule", icon: "ri-calendar-todo-line" },
  { id: "Compensation & Payroll", label: "Compensation", icon: "ri-money-dollar-circle-line" },
  { id: "Contacts & Address", label: "Contacts", icon: "ri-contacts-book-line" },
];

export const ImportColumnMapper = memo(function ImportColumnMapper({
  detectedHeaders,
  sampleValues,
  mapping,
  onUpdateMapping,
  onResetAutoMatch,
}: ImportColumnMapperProps) {
  const $ui = useAppUiText();
  const [activeCategory, setActiveCategory] = useState<SystemFieldCategory | "All">("All");
  const mappedCount = Object.values(mapping).filter(Boolean).length;

  const filteredFields = activeCategory === "All"
    ? SYSTEM_FIELDS
    : SYSTEM_FIELDS.filter((f) => f.category === activeCategory);

  return (
    <div className="space-y-3">
      {/* Top Banner */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50">
        <div>
          <h4 className="font-semibold text-foreground text-xs">{$ui("Form Field Scanner & Mapping")}</h4>
          <p className="text-[11px] text-muted-foreground">{$ui("Matched")}<strong className="text-primary dark:text-[#7ba3d4]">{mappedCount}</strong>{" "}{$ui("of")}{" "}{SYSTEM_FIELDS.length}{$ui("fields matching the system form.")}</p>
        </div>

        <button
          type="button"
          onClick={onResetAutoMatch}
          className="px-2.5 py-1 text-xs text-foreground bg-white border border-input rounded shadow-2xs hover:bg-accent transition-colors cursor-pointer"
        >
          <i className="ri-refresh-line mr-1 text-xs" />{$ui("Reset Auto-match")}</button>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setActiveCategory("All")}
          className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
            activeCategory === "All"
              ? "bg-primary text-primary-foreground"
              : "bg-muted text-foreground hover:bg-slate-200"
          }`}
        >{$ui("All Fields (")}{SYSTEM_FIELDS.length})
        </button>
        {CATEGORIES.map((c) => {
          const count = SYSTEM_FIELDS.filter((f) => f.category === c.id).length;
          const mapped = SYSTEM_FIELDS.filter((f) => f.category === c.id && mapping[f.key]).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCategory(c.id)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeCategory === c.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-slate-200"
              }`}
            >
              <i className={`${c.icon} text-xs`} />
              <span>{$ui(c.label)}</span>
              <span className="text-[10px] opacity-75">({mapped}/{count})</span>
            </button>
          );
        })}
      </div>

      {/* Mapping Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-72">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead className="bg-muted sticky top-0 z-10 text-foreground font-semibold border-b border-border">
              <tr>
                <th className="p-2.5 w-2/5 whitespace-nowrap">{$ui("System Form Field")}</th>
                <th className="p-2.5 w-2/5 whitespace-nowrap">{$ui("File Column (From Spreadsheet)")}</th>
                <th className="p-2.5 w-1/5 whitespace-nowrap">{$ui("Sample Preview")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-white">
              {filteredFields.map((field) => {
                const selectedHeader = mapping[field.key] || "";
                const sample = selectedHeader ? sampleValues[selectedHeader] || "—" : "—";
                const isMapped = Boolean(selectedHeader);

                return (
                  <tr
                    key={field.key}
                    className={`hover:bg-accent transition-colors ${
                      field.required && !isMapped ? "bg-amber-50/40 dark:bg-amber-950/20" : ""
                    }`}
                  >
                    <td className="p-2.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-foreground">{$ui(field.label)}</span>
                        {field.required && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-rose-50 text-rose-600 border border-rose-200">{$ui("Required")}</span>
                        )}
                        <span className="text-[10px] text-muted-foreground">({field.category})</span>
                      </div>
                    </td>

                    <td className="p-2.5">
                      <select
                        value={selectedHeader}
                        onChange={(e) => onUpdateMapping(field.key, e.target.value)}
                        className={`w-full h-7 px-2 text-xs rounded border transition-colors focus:outline-none focus:border-primary bg-white text-foreground ${
                          isMapped
                            ? "border-emerald-400 dark:border-emerald-600 bg-emerald-50/20"
                            : field.required
                            ? "border-amber-400 bg-amber-50/30"
                            : "border-input"
                        }`}
                      >
                        <option value="">{$ui("-- Do Not Import / Skip --")}</option>
                        {detectedHeaders.map((header) => (
                          <option key={header} value={header}>
                            {header}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="p-2.5 text-foreground font-mono text-[11px] truncate max-w-xs">
                      {isMapped ? (
                        <span className="text-foreground font-medium">{sample}</span>
                      ) : (
                        <span className="text-muted-foreground italic">{$ui("Unmapped")}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
