import { useRecordColumns } from "../attendance-logs/components/requestAppearance";
import { ScheduleBadge } from "../ScheduleRecordFields";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { ScheduleTemplate } from "./types";
import { resolveScheduleTemplateTotals } from "./scheduleTemplateTotals";
import { countActiveEmployees, isTemplateActive } from "./assignmentOwnership";

interface Props {
  item: ScheduleTemplate;
  idx: number;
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
  onEdit,
  onToggleStatus,
  onDuplicate,
  onDelete,
}: Props) {
  const $ui = useAppUiText();
  const { columnProps } = useRecordColumns();
  const itemClass = "cursor-pointer gap-2.5 text-sm";

  const { dayOffWeekend, workingDays } = resolveScheduleTemplateTotals(item);
  // Active assignments only: a disabled template holds nobody.
  const activeEmployees = countActiveEmployees(item);

  return (
    <tr className="hover:bg-accent transition-colors">
      <td {...columnProps("No.")} className="py-4 px-4 text-center font-bold text-muted-foreground">{idx + 1}</td>
      <td {...columnProps("Title")} className="py-4 px-4">
        <div className="font-bold text-foreground">{item.title}</div>
        {item.site_name && (
          <span className="text-[10px] text-muted-foreground font-medium mt-0.5 block">{$ui("Site / BU:")}{item.site_name}
          </span>
        )}
      </td>
      <td {...columnProps("Schedule Template Info")} className="py-4 px-4">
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
      <td {...columnProps("Day Off/Weekend")} className="py-4 px-4 text-center font-bold text-foreground">{dayOffWeekend}</td>
      {/* Working Days */}
      <td {...columnProps("Working Days")} className="py-4 px-4 text-center font-bold text-foreground">{workingDays}</td>
      <td {...columnProps("Total Employee")} className="py-4 px-4 text-center font-bold text-foreground">
        {activeEmployees}
        {!isTemplateActive(item) && activeEmployees === 0 && (
          <span className="ml-1 text-[10px] font-semibold text-muted-foreground">{$ui("(disabled)")}</span>
        )}
      </td>
      <td {...columnProps("Remark")} className="py-4 px-4 text-foreground text-xs">{item.remark || "—"}</td>
      <td {...columnProps("Status")} className="py-4 px-4 text-center">
        <ScheduleBadge status={item.status} className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-bold ${item.status === "Active" ? "bg-emerald-500 text-white" : "bg-amber-400 text-white"}`} />
      </td>
      <td className="py-4 px-4 text-center">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" title={$ui("Actions")} aria-label={$ui("Actions")}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[state=open]:bg-accent max-md:size-11">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="12" cy="19" r="2" />
              </svg>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[60] min-w-56 rounded-lg bg-card shadow-lg">
            <DropdownMenuItem onSelect={() => onEdit(item)} className={itemClass}>
              <i className="ri-edit-line text-base" aria-hidden="true" />{$ui("Edit this schedule template")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onToggleStatus(item.id)} className={itemClass}>
              <i className="ri-toggle-line text-base" aria-hidden="true" />
              {item.status === "Active" ? $ui("Disable this schedule template") : $ui("Activate this schedule template")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDuplicate(item)} className={itemClass}>
              <i className="ri-file-copy-line text-base" aria-hidden="true" />{$ui("Duplicate this schedule template")}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => onDelete(item.id)} className={itemClass}>
              <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui("Delete this schedule template")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </td>
    </tr>
  );
});
