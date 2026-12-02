import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useMemo } from "react";
import type { EmployeeFormState } from "../../../types";
import type { ModalManagerEmployee } from "../types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";

interface TermsReportingFieldsProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
  buManagers: ModalManagerEmployee[];
  buCeos: ModalManagerEmployee[];
}

const HIRING_STATUS_OPTIONS = [
  { value: "probation", label: "Probation" },
  { value: "intern", label: "Intern" },
  { value: "confirmed", label: "Confirmed / Active" },
  { value: "contractor", label: "Contractor" },
  { value: "apprentice", label: "Apprentice" },
];

export const TermsReportingFields = memo(function TermsReportingFields({
  form,
  onChange,
  buManagers,
  buCeos,
}: TermsReportingFieldsProps) {
  const $ui = useAppUiText();
  const isCustomManager =
    Boolean(form.line_manager) &&
    !buManagers.some((m) => {
      const name = formatKhmerFullName(m);
      return name.toLowerCase() === (form.line_manager || "").toLowerCase();
    }) &&
    !buCeos.some((m) => {
      const name = formatKhmerFullName(m);
      return name.toLowerCase() === (form.line_manager || "").toLowerCase();
    });

  const managerOptions = useMemo(() => {
    const list: Array<{ value: string; label: string; sublabel?: string; badge?: string }> = [];
    buManagers.forEach((m) => {
      const name = formatKhmerFullName(m);
      list.push({
        value: name,
        label: name,
        sublabel: formatEmployeeDesignation(m) || m.realRole || m.department || "Manager",
        badge: "Manager",
      });
    });
    buCeos.forEach((c) => {
      const name = formatKhmerFullName(c);
      list.push({
        value: name,
        label: name,
        sublabel: formatEmployeeDesignation(c) || c.realRole || "Executive",
        badge: "Executive",
      });
    });
    return list;
  }, [buManagers, buCeos]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Line Manager (Reporting Line) */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-xs font-extrabold text-foreground">{$ui("Line Manager (Reporting Line)")}</label>
          <span className="text-[10px] font-bold text-primary">
            {buManagers.length + buCeos.length}{$ui("in this BU")}</span>
        </div>
        <SearchableSelect
          options={managerOptions}
          value={form.line_manager || ""}
          onChange={(val) => {
            onChange("line_manager", val);
            const matched = [...buManagers, ...buCeos].find(
              (m) => formatKhmerFullName(m).toLowerCase() === val.toLowerCase()
            );
            onChange("reports_to", matched?.id || "");
          }}
          placeholder={$ui("Select Line Manager")}
          searchPlaceholder="Search manager..."
          showClear
        />

        {isCustomManager && (
          <div className="mt-2">
            <input
              type="text"
              value={form.line_manager}
              onChange={(e) => onChange("line_manager", e.target.value)}
              placeholder={$ui("Type reporting manager name & title")}
              className="w-full px-3.5 py-2 rounded-xl bg-amber-50/40 border border-amber-300 text-xs font-bold text-foreground focus:outline-none focus:border-primary"
            />
          </div>
        )}
      </div>

      {/* Hiring Status */}
      <div>
        <label className="block text-xs font-extrabold text-foreground mb-1">{$ui("Hiring Status")}</label>
        <SearchableSelect
          options={HIRING_STATUS_OPTIONS}
          value={form.hiring_status || "probation"}
          onChange={(val) => {
            onChange("hiring_status", val);
            if (val === "probation" || val === "intern") {
              onChange("status", "onboarding");
            } else if (val === "confirmed" || val === "passed") {
              onChange("status", "active");
            }
          }}
          placeholder={$ui("Select Hiring Status")}
          searchPlaceholder="Search status..."
        />
      </div>
    </div>
  );
});
