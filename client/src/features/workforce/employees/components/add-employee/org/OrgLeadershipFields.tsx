import { memo, useState, useEffect, useMemo } from "react";
import type { EmployeeFormState } from "../../../types";
import type { ModalManagerEmployee } from "../types";
import { SearchableSelect } from "@/components/SearchableSelect";
import { formatKhmerFullName } from "../../../nameUtils";
import { supabase } from "@/lib/supabase";
import type { OrgJoiningDepartmentItem } from "./OrgJoiningInfoSection";

interface OrgLeadershipFieldsProps {
  form: EmployeeFormState;
  onChange: (field: keyof EmployeeFormState, value: any) => void;
  buManagers: ModalManagerEmployee[];
  orgDepartments?: OrgJoiningDepartmentItem[];
}

export const OrgLeadershipFields = memo(function OrgLeadershipFields({
  form,
  onChange,
  buManagers,
  orgDepartments,
}: OrgLeadershipFieldsProps) {
  const [fetchedDepts, setFetchedDepts] = useState<OrgJoiningDepartmentItem[]>([]);
  const [workingShifts, setWorkingShifts] = useState<Array<{ id: string; name: string; start_time: string; end_time: string }>>([]);

  useEffect(() => {
    if (orgDepartments && orgDepartments.length > 0) return;
    supabase
      .from("departments")
      .select("id, name, branch_id, status, head_of_department_id, head_of_department_name")
      .is("deleted_at", null)
      .order("name")
      .then(({ data }) => {
        if (data) setFetchedDepts(data);
      });
  }, [orgDepartments]);

  const activeOrgDepts = orgDepartments && orgDepartments.length > 0 ? orgDepartments : fetchedDepts;

  useEffect(() => {
    let query = supabase
      .from("shifts")
      .select("id, name, start_time, end_time, shift_date, branch_id")
      .is("deleted_at", null)
      .order("shift_date").order("start_time");

    if (form.branch_id) query = query.eq("branch_id", form.branch_id);

    query.then(({ data }) => {
      if (!data) return;
      const unique = new Map<string, { id: string; name: string; start_time: string; end_time: string }>();
      data.forEach((shift) => {
        const key = `${shift.name}|${shift.start_time}|${shift.end_time}`;
        if (!unique.has(key)) unique.set(key, shift);
      });
      setWorkingShifts(Array.from(unique.values()));
    });
  }, [form.branch_id]);
  // Options for Head of Department: derived strictly from the Departments page at Org
  const hodOptions = useMemo(() => {
    const list: Array<{ value: string; label: string; sublabel: string; id?: string }> = [];
    const seenNames = new Set<string>();

    activeOrgDepts.forEach((dept) => {
      const hodName = dept.head_of_department_name?.trim();
      if (hodName && !seenNames.has(hodName.toLowerCase())) {
        seenNames.add(hodName.toLowerCase());
        const empMatch = buManagers.find((m) => {
          const mName = formatKhmerFullName(m).toLowerCase().trim();
          const hName = hodName.toLowerCase();
          return mName === hName || mName.includes(hName) || hName.includes(mName);
        });
        list.push({
          value: hodName,
          label: hodName,
          sublabel: `Head of ${dept.name}`,
          id: dept.head_of_department_id || empMatch?.id || "",
        });
      }
    });

    if (form.head_of_department && !seenNames.has(form.head_of_department.toLowerCase())) {
      list.push({
        value: form.head_of_department,
        label: form.head_of_department,
        sublabel: "Head of Department",
        id: form.head_of_department_id || "",
      });
    }

    list.sort((a, b) => a.label.localeCompare(b.label));
    return list;
  }, [activeOrgDepts, buManagers, form.head_of_department, form.head_of_department_id]);

  const selectedHodValue = useMemo(() => {
    if (!form.head_of_department && !form.head_of_department_id) return "";
    if (form.head_of_department) {
      const found = hodOptions.find(
        (opt) => opt.value.toLowerCase() === form.head_of_department.toLowerCase()
      );
      if (found) return found.value;
      return form.head_of_department;
    }
    if (form.head_of_department_id) {
      const found = hodOptions.find((opt) => opt.id === form.head_of_department_id);
      if (found) return found.value;
    }
    return "";
  }, [form.head_of_department, form.head_of_department_id, hodOptions]);

  return (
    <>
      {/* 9. Supervisor Name */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Supervisor Name</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={buManagers.map((m) => ({
              value: m.id,
              label: formatKhmerFullName(m),
              sublabel: m.realRole || m.role || m.position || m.department || "Staff",
            }))}
            value={form.reports_to || form.line_manager || ""}
            onChange={(val) => {
              if (!val) {
                onChange("reports_to", "");
                onChange("line_manager", "");
                return;
              }
              const matched = buManagers.find((m) => m.id === val || formatKhmerFullName(m) === val);
              onChange("reports_to", matched?.id || val);
              onChange("line_manager", matched ? formatKhmerFullName(matched) : val);
            }}
            placeholder="Search / Select Supervisor (Line Manager)..."
            searchPlaceholder="Type name or role to search..."
            showClear
          />
        </div>
      </div>

      {/* 10. Head of Department */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Head of Department</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={hodOptions}
            value={selectedHodValue}
            onChange={(val) => {
              if (!val) {
                onChange("head_of_department", "");
                onChange("head_of_department_id", "");
                return;
              }
              const matched = hodOptions.find(
                (opt) => opt.value.toLowerCase() === val.toLowerCase()
              );
              onChange("head_of_department", matched ? matched.label : val);
              onChange("head_of_department_id", matched?.id || "");
            }}
            placeholder="Search / Select Head of Department..."
            searchPlaceholder="Type name or department to search..."
            showClear
          />
        </div>
      </div>

      {/* 11. Approval Condition */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Approval Condition</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={[
              { value: "OR", label: "OR (Supervisor or Head of Department)" },
              { value: "AND", label: "AND (Supervisor and Head of Department)" },
            ]}
            value={form.leave_approval_condition || ""}
            onChange={(val) => onChange("leave_approval_condition", val || "")}
            placeholder="Select Approval Condition..."
            searchPlaceholder="Search condition..."
            showClear
          />
        </div>
      </div>

      {/* 12. Working Shift */}
      <div className="grid grid-cols-1 sm:grid-cols-3 items-center gap-2">
        <label className="text-xs font-normal text-slate-700 sm:text-right sm:pr-4">Working Shift</label>
        <div className="sm:col-span-2">
          <SearchableSelect
            options={workingShifts.map((shift) => ({
              value: shift.id,
              label: `${shift.start_time?.slice(0, 5) || "--:--"} - ${shift.end_time?.slice(0, 5) || "--:--"}`,
              sublabel: shift.name || "Working shift",
            }))}
            value={form.working_shift_id || ""}
            onChange={(val) => onChange("working_shift_id", val || "")}
            placeholder="Add Working Shift..."
            searchPlaceholder="Search working shift..."
            showClear
          />
        </div>
      </div>    </>
  );
});
