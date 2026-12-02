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
            onChange={(value) => onChange("schedule_template_id", value || "")}
            placeholder={$ui("Select Working Schedule...")}
            searchPlaceholder="Search schedule name..."
            showClear
          />
        </div>
      </div>
    </>
  );
});
