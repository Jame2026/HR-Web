import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { EmployeeFormState } from "../../../types";
import type { ModalManagerEmployee } from "../types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";
import type { OrgJoiningDepartmentItem } from "./OrgJoiningInfoSection";
import { HeadOfDivisionDepartmentSelect } from "../../HeadOfDivisionDepartmentSelect";

interface OrgLeadershipFieldsProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
  buManagers: ModalManagerEmployee[];
  orgDepartments?: OrgJoiningDepartmentItem[];
  scheduleTemplates?: Array<{ id: string; title: string }>;
}

function monthPeriod(offsetMonths: number): { from: string; to: string } {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths, 1));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offsetMonths + 1, 0));
  return { from: start.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
}

export const OrgLeadershipFields = memo(function OrgLeadershipFields({
  form,
  onChange,
  buManagers,
  orgDepartments,
  scheduleTemplates = [],
}: OrgLeadershipFieldsProps) {
  const $ui = useAppUiText();
  const scheduleOptions = useMemo(
    () => scheduleTemplates.map((schedule) => ({ value: schedule.id, label: schedule.title })),
    [scheduleTemplates],
  );

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Supervisor Name")}</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={buManagers.map((manager) => ({
              value: manager.id,
              label: formatKhmerFullName(manager),
              sublabel: formatEmployeeDesignation(manager) || manager.realRole || manager.department || "Staff",
            }))}
            value={form.reports_to || form.line_manager || ""}
            onChange={(value) => {
              if (!value) {
                onChange("reports_to", "");
                onChange("line_manager", "");
                return;
              }
              const matched = buManagers.find((manager) => manager.id === value || formatKhmerFullName(manager) === value);
              onChange("reports_to", matched?.id || value);
              onChange("line_manager", matched ? formatKhmerFullName(matched) : value);
            }}
            placeholder={$ui("Search / Select Supervisor (Line Manager)...")}
            searchPlaceholder="Type name or role to search..."
            showClear
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Head of Div. / Depart.")}</label>
        <div className="sm:col-span-2">
          <HeadOfDivisionDepartmentSelect
            name={form.head_of_department || ""}
            headId={form.head_of_department_id || ""}
            managers={buManagers}
            orgDepartments={orgDepartments}
            onChange={(name, headId) => {
              onChange("head_of_department", name);
              onChange("head_of_department_id", headId);
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Approval Condition")}</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={[
              { value: "OR", label: "OR (Supervisor or Head of Div. / Depart.)" },
              { value: "AND", label: "AND (Supervisor and Head of Div. / Depart.)" },
            ]}
            value={form.leave_approval_condition || ""}
            onChange={(value) => onChange("leave_approval_condition", value || "")}
            placeholder={$ui("Select Approval Condition...")}
            searchPlaceholder="Search condition..."
            showClear
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4">{$ui("Working Schedule")}</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={scheduleOptions}
            value={form.schedule_template_id || ""}
            onChange={(value) => {
              onChange("schedule_template_id", value || "");
              if (!value) {
                onChange("schedule_effective_from", "");
                onChange("schedule_effective_to", "");
              } else if (!form.schedule_effective_from) {
                onChange("schedule_effective_from", new Date().toISOString().slice(0, 10));
              }
            }}
            placeholder={$ui("Select Working Schedule...")}
            searchPlaceholder="Search schedule name..."
            showClear
          />
        </div>
      </div>

      {form.schedule_template_id && (
        <div className="grid grid-cols-1 sm:grid-cols-3 items-start gap-2">
          <label className="text-xs font-normal text-foreground sm:text-right sm:pr-4 sm:pt-2">
            {$ui("Schedule Period")}
          </label>
          <div className="sm:col-span-2 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label htmlFor="emp-schedule-effective-from" className="block text-[11px] font-medium text-muted-foreground mb-1">
                  {$ui("Effective From")}
                </label>
                <input
                  id="emp-schedule-effective-from"
                  type="date"
                  value={form.schedule_effective_from || ""}
                  onChange={(e) => onChange("schedule_effective_from", e.target.value)}
                  className="w-full h-[36px] px-2.5 bg-background border border-border rounded-[6px] text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label htmlFor="emp-schedule-effective-to" className="block text-[11px] font-medium text-muted-foreground mb-1">
                  {$ui("Effective To")}
                </label>
                <input
                  id="emp-schedule-effective-to"
                  type="date"
                  min={form.schedule_effective_from || undefined}
                  value={form.schedule_effective_to || ""}
                  onChange={(e) => onChange("schedule_effective_to", e.target.value)}
                  className="w-full h-[36px] px-2.5 bg-background border border-border rounded-[6px] text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const range = monthPeriod(0);
                  onChange("schedule_effective_from", range.from);
                  onChange("schedule_effective_to", range.to);
                }}
                className="px-2 py-1 rounded border border-border bg-muted/40 hover:bg-accent text-[11px] font-medium text-foreground cursor-pointer"
              >
                {$ui("This Month")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const range = monthPeriod(1);
                  onChange("schedule_effective_from", range.from);
                  onChange("schedule_effective_to", range.to);
                }}
                className="px-2 py-1 rounded border border-border bg-muted/40 hover:bg-accent text-[11px] font-medium text-foreground cursor-pointer"
              >
                {$ui("Next Month")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange("schedule_effective_from", new Date().toISOString().slice(0, 10));
                  onChange("schedule_effective_to", "");
                }}
                className="px-2 py-1 rounded border border-border bg-muted/40 hover:bg-accent text-[11px] font-medium text-foreground cursor-pointer"
              >
                {$ui("Ongoing")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
