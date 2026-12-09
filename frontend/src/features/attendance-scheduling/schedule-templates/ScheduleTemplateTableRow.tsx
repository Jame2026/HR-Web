import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { ScheduleTemplate } from "./types";
import { resolveScheduleTemplateTotals } from "./scheduleTemplateTotals";
import { countActiveEmployees, isTemplateActive } from "./assignmentOwnership";

interface Props {
  item: ScheduleTemplate;
  idx: number;
  actionMenuId: string | null;
  setActionMenuId: (id: string | null) => void;
  onEdit: (template: ScheduleTemplate) => void;
  onToggleStatus: (id: string) => void;
  onDuplicate: (template: ScheduleTemplate) => void;
  onDelete: (id: string) => void;
}

const DAYS_HEADER = [
  { key: "mon", label: "Mon" },
  { key: "tue", label: "Tue" },
  { key: "wed", label: "Wed" },
  { key: "thu", label: "Thu" },
  { key: "fri", label: "Fri" },
  { key: "sat", label: "Sat" },
  { key: "sun", label: "Sun" },
] as const;

export const ScheduleTemplateTableRow = memo(function ScheduleTemplateTableRow({
  item,
  idx,
  actionMenuId,
  setActionMenuId,
  onEdit,
  onToggleStatus,
  onDuplicate,
  onDelete,
}: Props) {
  const $ui = useAppUiText();
  const isMenuOpen = actionMenuId === item.id;

  const { dayOffWeekend, workingDays } = resolveScheduleTemplateTotals(item);
  // Active assignments only: a disabled template holds nobody.
  const activeEmployees = countActiveEmployees(item);

  return (
    <tr className="hover:bg-accent transition-colors">
      <td className="py-4 px-4 text-center font-bold text-muted-foreground">{idx + 1}</td>
      <td className="py-4 px-4">
        <div className="font-bold text-foreground">{item.title}</div>
        {item.site_name && (
          <span className="text-[10px] text-muted-foreground font-medium mt-0.5 block">{$ui("Site / BU:")}{item.site_name}
          </span>
        )}
      </td>
      <td className="py-4 px-4">
        <div className="flex flex-col items-center">
          <div className="grid grid-cols-7 gap-1 w-full max-w-[280px]">
            {DAYS_HEADER.map((d) => (
              <div key={d.key} className="text-center py-0.5 bg-muted text-foreground text-[10px] font-bold rounded">
                {$ui(d.label)}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 w-full max-w-[280px] mt-1">
            {DAYS_HEADER.map((d) => {
              const val = item.days[d.key] || "OFF";
              const isOff = val.toUpperCase() === "OFF";
              return (
                <div
                  key={d.key}
                  className={`text-center py-1 text-[10px] font-mono font-bold rounded border ${
                    isOff
                      ? "bg-muted text-muted-foreground border-border dark:bg-slate-800 dark:border-slate-700"
                      : "bg-white text-foreground border-input dark:bg-slate-900 dark:text-slate-200 dark:border-slate-600 shadow-2xs"
                  }`}
                  title={$ui("{{value0}}: {{value1}}", { value0: (d.label), value1: (val) })}
                >
                  {val}
                </div>
              );
            })}
          </div>
        </div>
      </td>
      {/* Day Off / Weekend */}
      <td className="py-4 px-4 text-center font-bold text-foreground">{dayOffWeekend}</td>
      {/* Working Days */}
      <td className="py-4 px-4 text-center font-bold text-foreground">{workingDays}</td>
      <td className="py-4 px-4 text-center font-bold text-foreground">
        {activeEmployees}
        {!isTemplateActive(item) && activeEmployees === 0 && (
          <span className="ml-1 text-[10px] font-semibold text-muted-foreground">{$ui("(disabled)")}</span>
        )}
      </td>
      <td className="py-4 px-4 text-foreground text-xs">{item.remark || "—"}</td>
      <td className="py-4 px-4 text-center">
        <span className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${item.status === "Active" ? "bg-emerald-500 text-white" : "bg-amber-400 text-white"}`}>
          {item.status}
        </span>
      </td>
      <td className="py-4 px-4 text-center relative">
        <div className="inline-block relative">
          <button
            type="button"
            onClick={() => setActionMenuId(isMenuOpen ? null : item.id)}
            className="w-7 h-7 bg-white border border-border rounded-lg text-muted-foreground hover:text-primary dark:hover:text-sky-400 hover:border-primary flex items-center justify-center cursor-pointer shadow-2xs transition-colors"
            title={$ui("Actions")}
          >
            <i className="ri-settings-4-line text-sm" />
          </button>
          {isMenuOpen && (
            <div className="absolute right-0 top-full mt-1 w-36 bg-white border border-border rounded-xl shadow-xl py-1 z-30 text-xs">
              <button
                type="button"
                onClick={() => { setActionMenuId(null); onEdit(item); }}
                className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer font-medium"
              >
                <i className="ri-edit-line text-blue-600" />
                <span>{$ui("Edit")}</span>
              </button>
              <button
                type="button"
                onClick={() => { setActionMenuId(null); onToggleStatus(item.id); }}
                className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer font-medium"
              >
                <i className="ri-toggle-line text-amber-600" />
                <span>{item.status === "Active" ? $ui("Disable") : $ui("Activate")}</span>
              </button>
              <button
                type="button"
                onClick={() => { setActionMenuId(null); onDuplicate(item); }}
                className="w-full text-left px-3 py-1.5 hover:bg-accent text-foreground flex items-center gap-2 cursor-pointer font-medium"
              >
                <i className="ri-file-copy-line text-indigo-600" />
                <span>{$ui("Duplicate")}</span>
              </button>
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={() => { setActionMenuId(null); onDelete(item.id); }}
                className="w-full text-left px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2 cursor-pointer font-medium"
              >
                <i className="ri-delete-bin-line" />
                <span>{$ui("Delete")}</span>
              </button>
            </div>
          )}
        </div>
      </td>
    </tr>
  );
});
