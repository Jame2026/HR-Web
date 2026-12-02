import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import type { BasicInfoOrgProps } from "./types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName, formatEmployeeDesignation, formatEmployeePosition } from "@/shared/lib/employeeName";
import { cleanOrgUnitName } from "../../../orgUnitUtils";

export const ProfileOrgHierarchyFields = memo(function ProfileOrgHierarchyFields({
  employee,
  form,
  setForm,
  editing,
  manager,
  allEmployees,
  branches,
}: BasicInfoOrgProps) {
  const $ui = useAppUiText();
  const [dbDivisions, setDbDivisions] = useState<string[]>([]);

  useEffect(() => {
    api.get<any[]>("/reference/divisions").catch(() => null).then((data) => {
        if (data && data.length > 0) {
          setDbDivisions(
            Array.from(
              new Set(
                data
                  .filter((d) => !d.status || d.status !== "disabled")
                  .map((d) => d.name.trim())
                  .filter(Boolean)
              )
            )
          );
        }
      });
  }, []);

  const allDivisionOptions = Array.from(
    new Set([
      ...(form.division ? [form.division] : []),
      ...(employee.division ? [employee.division] : []),
      ...dbDivisions,
    ])
  );
  return (
    <>
      {/* Business Unit (BU) */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Business Unit (BU)")}</label>
        {editing && branches && branches.length > 0 ? (
          <SearchableSelect
            options={branches.map((b) => ({ value: b.id, label: b.name }))}
            value={form.branch_id || employee.branch_id || ""}
            onChange={(bId) => {
              const selectedBranch = branches.find((b) => b.id === bId);
              setForm({
                ...form,
                branch_id: bId || null,
                bu_full_name: selectedBranch?.name || null,
                reports_to: null,
                line_manager: null,
              });
            }}
            placeholder={$ui("Select Business Unit")}
            searchPlaceholder="Search BU..."
            showClear
          />
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-black text-primary">
              {employee.bu_full_name || employee.branches?.name || $ui("OPS sulotion")}
            </span>
            {employee.code_bu && (
              <span className="text-[10px] font-mono font-black px-1.5 py-0.2 rounded bg-blue-100 text-primary">
                [{employee.code_bu}]
              </span>
            )}
            {employee.handle_bu && (
              <span className="text-[10px] text-muted-foreground font-mono">{employee.handle_bu}</span>
            )}
          </div>
        )}
      </div>

      {/* Division */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Division")}</label>
        {editing ? (
          <SearchableSelect
            options={allDivisionOptions}
            value={form.division || employee.division || ""}
            onChange={(val) => setForm({ ...form, division: val })}
            placeholder={$ui("Select Division")}
            searchPlaceholder="Search division..."
            showClear
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{cleanOrgUnitName(employee.division) || "—"}</p>
        )}
      </div>

      {/* Department */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Department")}</label>
        {editing ? (
          <input
            value={form.department || ""}
            onChange={(e) => setForm({ ...form, department: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{cleanOrgUnitName(employee.department) || "—"}</p>
        )}
      </div>

      {/* Position / Role */}
      <div>
        <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1">{$ui("Position & Role")}</label>
        {editing ? (
          <input
            value={form.position || form.role || ""}
            onChange={(e) =>
              setForm({ ...form, position: e.target.value, role: e.target.value })
            }
            className="w-full px-3 py-2 rounded-xl border border-input text-xs font-bold focus:outline-none focus:border-primary"
          />
        ) : (
          <p className="text-xs text-foreground font-bold">{formatEmployeePosition(employee.position || employee.role, employee.employee_level)}</p>
        )}
      </div>

      {/* Line Manager */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="block text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Line Manager (Reporting Line)")}</label>
          {editing && (
            <span className="text-[10px] font-bold text-primary">
              {allEmployees.length}{$ui("in this BU")}</span>
          )}
        </div>
        {editing ? (
          <SearchableSelect
            options={allEmployees.map((e) => ({
              value: e.id,
              label: formatKhmerFullName(e),
              sublabel: formatEmployeeDesignation(e) || e.department || "",
            }))}
            value={form.reports_to || ""}
            onChange={(val) => {
              const matched = allEmployees.find((m) => m.id === val);
              setForm({
                ...form,
                reports_to: val || null,
                line_manager: matched ? formatKhmerFullName(matched) : null,
              });
            }}
            placeholder={$ui("Select Line Manager")}
            searchPlaceholder="Search manager..."
            showClear
          />
        ) : (
          <div className="flex items-center gap-1.5">
            <i className="ri-user-star-line text-primary text-xs" />
            <span className="text-xs font-bold text-foreground">
              {manager
                ? $ui("{{value0}} ({{value1}})", { value0: formatKhmerFullName(manager), value1: formatEmployeeDesignation(manager) || manager.role || $ui("Staff") })
                : employee.line_manager || $ui("No manager")}
            </span>
          </div>
        )}
      </div>
    </>
  );
});
