import { useRecordColumns } from "../attendance-logs/components/requestAppearance";
import { StatusStyleMenuItem } from "../attendance-logs/components/StatusStyleProvider";
import { ScheduleSearch } from "../ScheduleRecordFields";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useMemo, memo } from "react";
import type { ScheduleTemplate } from "./types";
import { ScheduleTemplateTableRow } from "./ScheduleTemplateTableRow";
import { ScheduleActions } from "../ScheduleActions";
import { DropdownMenuItem } from "@/shared/components/ui/dropdown-menu";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface Props {
  templates: ScheduleTemplate[];
  onCreateNew: () => void;
  onEdit: (template: ScheduleTemplate) => void;
  onDelete: (id: string) => void;
  onToggleStatus: (id: string) => void;
  onDuplicate: (template: ScheduleTemplate) => void;
  onNavigateToShifts?: () => void;
}

export const ScheduleTemplatesView = memo(function ScheduleTemplatesView({
  templates,
  onCreateNew,
  onEdit,
  onDelete,
  onToggleStatus,
  onDuplicate,
  onNavigateToShifts,
}: Props) {
  const $ui = useAppUiText();
  const { columnProps, headingText } = useRecordColumns();
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!search.trim()) return templates;
    const q = search.toLowerCase();
    return templates.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        (t.remark && t.remark.toLowerCase().includes(q)) ||
        (t.site_name && t.site_name.toLowerCase().includes(q)) ||
        Object.values(t.days).some((d) => d.toLowerCase().includes(q))
    );
  }, [templates, search]);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">{$ui("Schedule Templates")}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{$ui("Configure weekly recurring shift templates and assign staff to schedules.")}</p>
        </div>

        <ScheduleActions
          onCreateNew={onCreateNew}
          settings={
            <>
              {onNavigateToShifts && (
                <DropdownMenuItem onSelect={onNavigateToShifts}>
                  <AppIcon className="ri-time-line size-4 text-muted-foreground" />
                  {$ui("Shifts")}
                </DropdownMenuItem>
              )}
              <StatusStyleMenuItem />
            </>
          }
        />
      </div>

      <div className="bg-white rounded-2xl border border-border shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between gap-4">
          <ScheduleSearch value={search} onChange={setSearch} />
          <span className="text-xs text-muted-foreground font-semibold hidden sm:inline">
            {filtered.length} {filtered.length === 1 ? $ui("template") : $ui("templates")}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-muted text-muted-foreground font-bold border-b border-border">
                <th {...columnProps("No.")} className="py-3 px-4 w-12 text-center">{headingText("No.")}</th>
                <th {...columnProps("Title")} className="py-3 px-4 min-w-[240px]">{headingText("Title")}</th>
                <th {...columnProps("Schedule Template Info")} className="py-3 px-4 min-w-[320px] text-center">{headingText("Schedule Template Info")}</th>
                <th {...columnProps("Day Off/Weekend")} className="py-3 px-4 text-center min-w-[100px]">{headingText("Day Off/Weekend")}</th>
                <th {...columnProps("Working Days")} className="py-3 px-4 text-center min-w-[100px]">{headingText("Working Days")}</th>
                <th {...columnProps("Total Employee")} className="py-3 px-4 text-center min-w-[110px]">{headingText("Total Employee")}</th>
                <th {...columnProps("Remark")} className="py-3 px-4 min-w-[180px]">{headingText("Remark")}</th>
                <th {...columnProps("Status")} className="py-3 px-4 text-center min-w-[100px]">{headingText("Status")}</th>
                <th className="py-3 px-4 text-center w-16">{$ui("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-muted-foreground">
                    <i className="ri-calendar-line text-3xl mb-2 block" />{$ui("No schedule templates found")}</td>
                </tr>
              ) : (
                filtered.map((item, idx) => (
                  <ScheduleTemplateTableRow
                    key={item.id}
                    item={item}
                    idx={idx}
                    onEdit={onEdit}
                    onToggleStatus={onToggleStatus}
                    onDuplicate={onDuplicate}
                    onDelete={onDelete}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
});
