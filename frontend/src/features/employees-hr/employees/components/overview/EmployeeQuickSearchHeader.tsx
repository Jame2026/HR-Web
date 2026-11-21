import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useMemo, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { Employee } from "../../types";

import { formatBiometricId } from "@/lib/biometricUtils";
import { formatEmployeeDesignation } from "@/shared/lib/employeeName";
import { matchEmployeeSearch } from "../../searchUtils";

interface EmployeeQuickSearchHeaderProps {
  currentEmployee: Employee;
  allEmployees: any[];
}

export const EmployeeQuickSearchHeader: React.FC<EmployeeQuickSearchHeaderProps> = ({
  currentEmployee,
  allEmployees,
}) => {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const results = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    return allEmployees
      .filter((e) => matchEmployeeSearch(e, q))
      .slice(0, 10);
  }, [allEmployees, query]);

  const handleSelect = (empId: string) => {
    setIsOpen(false);
    setQuery("");
    navigate(`/employees/${empId}`);
  };

  const staffId = currentEmployee.biometric_user_id || "—";
  const fullName = `${currentEmployee.last_name || ""} ${currentEmployee.first_name || ""}`.trim();

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4" ref={wrapperRef}>
      <div className="flex items-center gap-3">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Active Staff Record:")}</span>
        <div className="inline-flex items-center gap-2 bg-white px-3 py-1 rounded-full border border-border shadow-2xs text-xs">
          <span className="font-bold text-primary bg-indigo-50 px-1.5 py-0.5 rounded font-mono">{$ui("ID:")}{staffId}
          </span>
          <span className="font-medium text-foreground">{fullName}</span>
          <span className="text-muted-foreground">{$ui("&middot;")}</span>
          <span className="text-muted-foreground">{currentEmployee.department || $ui("General")}</span>
        </div>
      </div>

      <div className="relative w-full md:w-80">
        <div className="relative">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm" />
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => query.trim() && setIsOpen(true)}
            placeholder={$ui("Search staff by Name or ID...")}
            className="w-full pl-9 pr-8 py-2 bg-white border border-border rounded-lg text-xs text-foreground placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-2xs"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <i className="ri-close-line text-sm" />
            </button>
          )}
        </div>

        {isOpen && results.length > 0 && (
          <div className="absolute right-0 top-full mt-1.5 w-full bg-white border border-border rounded-xl shadow-lg z-50 overflow-hidden py-1">
            <div className="px-3 py-1.5 text-[10px] font-bold uppercase text-muted-foreground border-b border-border">{$ui("Matching Staff (")}{results.length})
            </div>
            {results.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => handleSelect(emp.id)}
                className="w-full text-left px-3 py-2 flex items-center justify-between hover:bg-indigo-50/60 transition-colors text-xs cursor-pointer border-b border-gray-50 last:border-0"
              >
                <div>
                  <div className="font-semibold text-foreground flex items-center gap-1.5">
                    <span>{emp.last_name} {emp.first_name}</span>
                    {emp.kh_name && <span className="text-muted-foreground font-normal">({emp.kh_name})</span>}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {emp.branches?.name ? $ui("{{value0}} ·", { value0: (emp.branches.name) }) : ""}{formatEmployeeDesignation(emp, $ui("Staff"))}
                  </div>
                </div>
                <div className="font-mono text-[11px] font-bold text-primary bg-indigo-50 px-2 py-0.5 rounded shrink-0">{$ui("ID:")}{formatBiometricId(emp.biometric_user_id, emp.branches?.name) || emp.biometric_user_id || emp.employee_code || "—"}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
