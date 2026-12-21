import { useRecordColumns } from "../requestAppearance";
import { StatusStyleMenuItem } from "../StatusStyleProvider";
import { ScheduleBadge, ScheduleSearch } from "../../../ScheduleRecordFields";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, memo } from "react";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import type { ManagedShift } from "./types";

interface ShiftsListViewProps {
  shifts: ManagedShift[];
  onCreateNew: () => void;
  onOpenPolicy?: () => void;
  onEdit: (shift: ManagedShift) => void;
  onDelete: (id: string) => void;
  onDuplicate: (shift: ManagedShift) => void;
}

export const ShiftsListView = memo(function ShiftsListView({
  shifts,
  onCreateNew,
  onOpenPolicy,
  onEdit,
  onDelete,
  onDuplicate,
}: ShiftsListViewProps) {
  const $ui = useAppUiText();
  const { columnProps, headingText } = useRecordColumns();
  const [search, setSearch] = useState("");
  const itemClass = "cursor-pointer gap-2.5 text-sm";

  const filtered = useMemo(() => {
    if (!search.trim()) return shifts;
    const q = search.toLowerCase();
    return shifts.filter(
      (s) =>
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.time_display.toLowerCase().includes(q)
    );
  }, [shifts, search]);

  return (
    <div className="space-y-4">
      {/* Top Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Shifts")}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure working hours, shift codes, and break allowances.")}</p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" className="h-11 w-11 gap-1.5 rounded-lg px-0 sm:h-10 sm:w-auto sm:px-4" aria-label={$ui("Add Shift")}>
                <AppIcon className="ri-add-line size-4" />
                <span className="hidden sm:inline">{$ui("Add Shift")}</span>
                <AppIcon className="hidden ri-arrow-down-s-line size-4 opacity-90 sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-lg">
              <DropdownMenuItem onSelect={onCreateNew}>
                <AppIcon className="ri-add-circle-line size-4 text-muted-foreground" />
                {$ui("Create New Shift")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="outline" size="icon" aria-label={$ui("Settings")} className="h-11 w-11 rounded-lg">
                <AppIcon className="ri-more-line" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 rounded-lg">
              {onOpenPolicy && (
                <DropdownMenuItem onSelect={onOpenPolicy}>
                  <AppIcon className="ri-settings-3-line size-4 text-muted-foreground" />
                  {$ui("Working Hours Policy")}
                </DropdownMenuItem>
              )}
              <StatusStyleMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Card Table Container */}
      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Search Bar */}
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-4">
          <ScheduleSearch value={search} onChange={setSearch} />

          <span className="text-xs text-muted-foreground font-semibold hidden sm:inline">
            {filtered.length} {filtered.length === 1 ? $ui("shift") : $ui("shifts")}
          </span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
                <th {...columnProps("No.")} className="py-3 px-4 w-12 text-center">{headingText("No.")}</th>
                <th {...columnProps("Shift Code")} className="py-3 px-4 min-w-[120px]">{headingText("Shift Code")}</th>
                <th {...columnProps("Shift Name")} className="py-3 px-4 min-w-[280px]">{headingText("Shift Name")}</th>
                <th {...columnProps("Time")} className="py-3 px-4 min-w-[200px]">{headingText("Time")}</th>
                <th {...columnProps("Late & Grace Policy")} className="py-3 px-4 min-w-[220px]">{headingText("Late & Grace Policy")}</th>
                <th {...columnProps("Color")} className="py-3 px-4 text-center w-24">{headingText("Color")}</th>
                <th {...columnProps("Total Hours")} className="py-3 px-4 min-w-[130px]">{headingText("Total Hours")}</th>
                <th className="py-3 px-4 text-center w-16">{$ui("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-muted-foreground">
                    <i className="ri-calendar-event-line text-3xl mb-2 block" />
                    <span>{$ui("No shifts found")}</span>
                  </td>
                </tr>
              ) : (
                filtered.map((s, idx) => (
                  <tr
                    key={s.id}
                    className="hover:bg-accent transition-colors"
                  >
                    <td {...columnProps("No.")} className="py-4 px-4 text-center font-bold text-muted-foreground">
                      {idx + 1}
                    </td>

                    <td {...columnProps("Shift Code")} className="py-4 px-4 font-mono font-bold text-foreground">
                      {s.code}
                    </td>

                    <td {...columnProps("Shift Name")} className="py-4 px-4 font-semibold text-foreground">
                      {s.name}
                    </td>

                    <td {...columnProps("Time")} className="py-4 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs text-foreground">
                          {s.time_display}
                        </span>
                        {s.is_overnight && (
                          <ScheduleBadge status="Overnight" className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200/60" />
                        )}
                      </div>
                    </td>

                    <td {...columnProps("Late & Grace Policy")} className="py-4 px-4">
                      <div className="flex flex-col items-start gap-1 text-xs font-medium">
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {$ui("Late:")}{s.late_grace_minutes ?? 15}m{" "}
                          <span className="font-normal">
                            ({s.late_count_mode === "after_grace" ? $ui("after grace") : $ui("from start")})
                          </span>
                        </span>
                        <span
                          className={
                            (s.early_leave_grace_minutes ?? 0) === 0
                              ? "text-red-600 dark:text-red-400"
                              : "text-emerald-700 dark:text-emerald-400"
                          }
                        >
                          {$ui("Early:")}
                          {(s.early_leave_grace_minutes ?? 0) === 0
                            ? $ui("Strict (No grace)")
                            : $ui("{{value0}}m", { value0: s.early_leave_grace_minutes })}
                        </span>
                        {(s.deduct_late_from_hours || s.deduct_early_from_hours) && (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-red-600 dark:text-red-400">
                            {s.deduct_late_from_hours && <span>{$ui("Deduct Late")}</span>}
                            {s.deduct_early_from_hours && <span>{$ui("Deduct Early")}</span>}
                          </div>
                        )}
                      </div>
                    </td>

                    <td {...columnProps("Color")} className="py-4 px-4 text-center">
                      <span
                        className="inline-block w-8 h-4 rounded shadow-2xs"
                        style={{ backgroundColor: s.color || "#253C7D" }}
                        title={s.color}
                      />
                    </td>

                    <td {...columnProps("Total Hours")} className="py-4 px-4 font-bold text-foreground">
                      {s.total_work_hours}{$ui("Hours")}</td>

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
                          <DropdownMenuItem onSelect={() => onEdit(s)} className={itemClass}>
                            <i className="ri-edit-line text-base" aria-hidden="true" />{$ui("Edit this shift")}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onDuplicate(s)} className={itemClass}>
                            <i className="ri-file-copy-line text-base" aria-hidden="true" />{$ui("Duplicate this shift")}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => onDelete(s.id)} className={itemClass}>
                            <i className="ri-delete-bin-line text-base" aria-hidden="true" />{$ui("Delete this shift")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
