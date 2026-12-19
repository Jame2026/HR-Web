import { useEffect, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { SearchableSelect } from "@/components/SearchableSelect";
import { approvalApi } from "./api";

/** Searchable employee picker for a reviewer; keeps the chosen employee's name shown while searching. */
export function EmployeeSelect({ target, onChange }: Readonly<{ target?: string; onChange: (value: string, employee?: { id: string; name: string; code: string | null }) => void }>) {
  const $ui = useUiText();
  const [query, setQuery] = useState("");
  const [employees, setEmployees] = useState<Awaited<ReturnType<typeof approvalApi.searchEmployees>>>([]);
  const [selected, setSelected] = useState<{ id: string; name: string; code: string | null }>();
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
    label: employee.code ? `${employee.name} · ${employee.code}` : employee.name,
  }));
  const selectedLabel = selected && selected.id === target
    ? [selected.name, selected.code].filter(Boolean).join(" · ")
    : target;
  return <SearchableSelect
    portalled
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
