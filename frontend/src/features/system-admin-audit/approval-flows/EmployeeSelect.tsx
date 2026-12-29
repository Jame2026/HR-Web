import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { SearchableSelect, type SearchableSelectProps } from "@/components/SearchableSelect";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import { approvalApi, type ApprovalEmployee } from "./api";

export function EmployeeSelect({ target, onChange, openRef }: Readonly<{
  target?: string;
  openRef?: SearchableSelectProps["openRef"];
  onChange: (value: string, employee?: { id: string; name: string; code: string | null }) => void;
}>) {
  const $ui = useUiText();
  const [query, setQuery] = useState("");
  const [employees, setEmployees] = useState<ApprovalEmployee[]>([]);
  const [selected, setSelected] = useState<ApprovalEmployee>();
  useEffect(() => {
    if (!target) return;
    let active = true;
    approvalApi.searchEmployees(target).then(rows => {
      if (active) setSelected(rows.find(row => row.id === target));
    }).catch(() => undefined);
    return () => { active = false; };
  }, [target]);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      approvalApi.searchEmployees(query).then(rows => { if (active) setEmployees(rows); }).catch(() => { if (active) setEmployees([]); });
    }, 200);
    return () => { active = false; window.clearTimeout(timer); };
  }, [query]);
  const options = employees.map(employee => ({
    value: employee.id,
    label: employee.name,
    sublabel: formatEmployeeDesignation({
      position: employee.position,
      role: employee.role,
      employee_level: employee.employeeLevel,
    }) || employee.department || $ui("Staff"),
    avatarUrl: employee.avatarUrl ?? null,
  }));
  const selectedLabel = selected && selected.id === target ? selected.name : target;
  return <SearchableSelect
    openRef={openRef}
    portalled
    showCount
    options={options}
    value={target || ""}
    selectedLabel={selectedLabel}
    placeholder={$ui("Select employee")}
    searchPlaceholder="Search employees"
    onSearchChange={value => {
      if (value !== query) setEmployees([]);
      setQuery(value);
    }}
    onChange={value => {
      const person = employees.find(employee => employee.id === value);
      setSelected(person ?? selected);
      onChange(value, person);
    }}
    buttonClassName="min-h-10 !rounded-lg !bg-background !text-sm"
  />;
}
