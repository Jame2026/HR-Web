/* eslint-disable react-refresh/only-export-components */
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useRef } from "react";
import { formatKhmerFullName, formatEmployeeDesignation } from "@/shared/lib/employeeName";

export interface SearchableEmployee {
  id: string;
  first_name?: string;
  last_name?: string;
  display_name?: string | null;
  full_name?: string | null;
  department?: string;
  role?: string;
  position?: string | null;
  employee_level?: string | null;
  avatar_url?: string | null;
  branch_id?: string | null;
  branch_name?: string | null;
  email?: string | null;
  app_role?: string | null;
  is_manager?: boolean;
  employee_id?: string | null;
}

interface Props {
  id?: string;
  employees: SearchableEmployee[];
  value: string;
  onChange: (employeeId: string) => void;
  placeholder?: string;
  excludeIds?: string[];
}

export function getSearchableEmployeeDisplayName(e?: SearchableEmployee | null): string {
  if (!e) return "";
  return e.display_name?.trim() || e.full_name?.trim() || formatKhmerFullName(e) || "Employee";
}

/** Position with its level, e.g. "Senior HR & Admin Officer (Senior)", for the option sublabel. */
export function getSearchableEmployeeDesignation(e?: SearchableEmployee | null): string {
  return formatEmployeeDesignation(e) || e?.app_role?.trim() || "";
}

export function getSearchableEmployeeInitials(e?: SearchableEmployee | null): string {
  if (!e) return "E";
  const name = getSearchableEmployeeDisplayName(e);
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (name[0] || "E").toUpperCase();
}

/**
 * Searchable employee combobox - type to filter by name, ID, department, role, or BU/branch;
 * pick with mouse or keyboard (up/down + Enter, Esc to close). Reused by the
 * Leave request modal and the Shifts assign-employee modal.
 */
export default function EmployeeSearchSelect({
  id,
  employees,
  value,
  onChange,
  placeholder = "Search by name, employee ID, department...",
  excludeIds = [],
}: Props) {
  const $ui = useAppUiText();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const available = employees.filter((e) => !excludeIds.includes(e.id));
  const selected = available.find((e) => e.id === value) || null;

  const filtered = available.filter((e) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    const name = getSearchableEmployeeDisplayName(e).toLowerCase();
    const raw = `${e.last_name || ""} ${e.first_name || ""}`.toLowerCase();
    return `${name} ${raw} ${e.employee_id || ""} ${e.department || ""} ${e.role || ""} ${e.position || ""} ${e.employee_level || ""} ${getSearchableEmployeeDesignation(e)} ${e.app_role || ""} ${e.branch_name || ""}`.toLowerCase().includes(q);
  });

  // Close when clicking anywhere outside the combobox.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Clear the search text whenever the selection is cleared externally
  // (e.g. a successful submit resets the parent's value to "").
  useEffect(() => {
    if (!value) setQuery("");
  }, [value]);

  return (
    <div className="relative" ref={ref}>
      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          value={open ? query : selected ? getSearchableEmployeeDisplayName(selected) : query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlight(0);
            if (!e.target.value) onChange("");
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setHighlight((h) => (filtered.length ? Math.min(h + 1, filtered.length - 1) : 0));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setHighlight((h) => Math.max(h - 1, 0));
            } else if (e.key === "Enter") {
              const emp = filtered[highlight];
              if (emp) {
                e.preventDefault();
                onChange(emp.id);
                setQuery(getSearchableEmployeeDisplayName(emp));
                setOpen(false);
              }
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={$ui(placeholder)}
          className="w-full pl-9 pr-9 py-2.5 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:border-primary bg-white"
        />
        <i className="ri-arrow-down-s-line absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
      </div>

      {open && (
        <div className="absolute z-20 mt-1.5 w-full bg-white border border-border rounded-xl shadow-xl max-h-60 overflow-y-auto py-1">
          <p className="px-3 py-1.5 text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
            {filtered.length}{" "}{$ui("employee")}{filtered.length === 1 ? "" : "s"}
            {query.trim() ? $ui("matching \"{{value0}}\"", { value0: (query.trim()) }) : ""}
          </p>
          {filtered.length === 0 ? (
            <p className="px-3 py-4 text-[12px] text-muted-foreground">{$ui("No employees match your search.")}</p>
          ) : (
            filtered.map((emp, i) => {
              const isSelected = emp.id === value;
              return (
                <button
                  key={emp.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onChange(emp.id);
                    setQuery(getSearchableEmployeeDisplayName(emp));
                    setOpen(false);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                  className={`w-full flex items-center gap-3 px-3 py-2 text-left transition-colors cursor-pointer ${i === highlight ? "bg-muted" : ""}`}
                >
                  <span className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-[10px] font-bold shrink-0 overflow-hidden">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} alt="" className="w-7 h-7 object-cover" />
                    ) : (
                      getSearchableEmployeeInitials(emp)
                    )}
                  </span>
                  <span className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-[13px] font-medium text-foreground truncate">
                          {$ui(getSearchableEmployeeDisplayName(emp))}
                        </span>
                        {emp.employee_id && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-muted text-foreground font-bold shrink-0">
                            {emp.employee_id}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="block text-[11px] text-muted-foreground truncate" title={[emp.department, getSearchableEmployeeDesignation(emp)].filter(Boolean).join(" · ")}>
                      {[emp.department, getSearchableEmployeeDesignation(emp)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                  {isSelected && <i className="ri-check-line text-primary text-sm shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
