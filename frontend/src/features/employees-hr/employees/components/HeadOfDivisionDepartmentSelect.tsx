import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useEffect, useMemo, useState } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { api } from "@/shared/lib/apiClient";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import type { OrgJoiningDepartmentItem } from "./add-employee/org/OrgJoiningInfoSection";

interface OrgJoiningDivisionItem {
  id: string;
  name: string;
  status?: string | null;
  head_of_division_id?: string | null;
  head_of_division_name?: string | null;
}

interface HeadOfDivisionDepartmentSelectProps {
  name: string;
  headId?: string;
  onChange: (name: string, headId: string) => void;
  managers?: any[];
  orgDepartments?: OrgJoiningDepartmentItem[];
  placeholder?: string;
}

export const HeadOfDivisionDepartmentSelect = memo(function HeadOfDivisionDepartmentSelect({
  name,
  headId = "",
  onChange,
  managers = [],
  orgDepartments,
  placeholder,
}: HeadOfDivisionDepartmentSelectProps) {
  const $ui = useAppUiText();
  const [fetchedDepts, setFetchedDepts] = useState<OrgJoiningDepartmentItem[]>([]);
  const [fetchedDivisions, setFetchedDivisions] = useState<OrgJoiningDivisionItem[]>([]);

  useEffect(() => {
    if (orgDepartments && orgDepartments.length > 0) return;
    api.get<OrgJoiningDepartmentItem[]>("/reference/departments", { cache: "no-store" })
      .then((data) => setFetchedDepts(data || []))
      .catch(() => setFetchedDepts([]));
  }, [orgDepartments]);

  useEffect(() => {
    api.get<OrgJoiningDivisionItem[]>("/reference/divisions", { cache: "no-store" })
      .then((data) => setFetchedDivisions((data || []).filter((division) => !division.status || division.status !== "disabled")))
      .catch(() => setFetchedDivisions([]));
  }, []);

  const activeOrgDepts = orgDepartments && orgDepartments.length > 0 ? orgDepartments : fetchedDepts;
  const options = useMemo(() => {
    const list: Array<{ value: string; label: string; sublabel: string; id?: string }> = [];
    const seenNames = new Set<string>();
    const findEmployeeId = (headName: string) => managers.find((manager) => {
      const managerName = formatKhmerFullName(manager).toLowerCase().trim();
      const normalizedHead = headName.toLowerCase();
      return managerName === normalizedHead || managerName.includes(normalizedHead) || normalizedHead.includes(managerName);
    })?.id || "";
    const addHead = (nameValue: string | null | undefined, id: string | null | undefined, sublabel: string) => {
      const headName = nameValue?.trim();
      if (!headName || seenNames.has(headName.toLowerCase())) return;
      seenNames.add(headName.toLowerCase());
      list.push({ value: headName, label: headName, sublabel, id: id || findEmployeeId(headName) });
    };

    fetchedDivisions.forEach((division) => addHead(division.head_of_division_name, division.head_of_division_id, `Head of Division ${division.name}`));
    activeOrgDepts.forEach((department) => addHead(department.head_of_department_name, department.head_of_department_id, `Head of Department ${department.name}`));
    if (name && !seenNames.has(name.toLowerCase())) {
      list.push({ value: name, label: name, sublabel: "Head of Div. / Depart.", id: headId });
    }
    list.sort((left, right) => left.label.localeCompare(right.label));
    return list;
  }, [activeOrgDepts, fetchedDivisions, managers, name, headId]);

  const selectedValue = useMemo(() => {
    if (name) return options.find((option) => option.value.toLowerCase() === name.toLowerCase())?.value || name;
    if (headId) return options.find((option) => option.id === headId)?.value || "";
    return "";
  }, [name, headId, options]);

  return (
    <SearchableSelect
      options={options}
      value={selectedValue}
      onChange={(value) => {
        if (!value) {
          onChange("", "");
          return;
        }
        const matched = options.find((option) => option.value.toLowerCase() === value.toLowerCase());
        onChange(matched?.label || value, matched?.id || "");
      }}
      placeholder={placeholder || $ui("Search / Select Head of Div. / Depart....")}
      searchPlaceholder="Type name, division, or department to search..."
      showClear
    />
  );
});
