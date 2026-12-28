import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown, Mail, Phone, Search, UserX, X } from "lucide-react";
import type { DirectoryEmployee } from "../types";
import { FIELD, LABEL } from "./addUserStyles";

interface EmployeeAutofillSelectProps {
  employees: DirectoryEmployee[];
  selectedEmployeeEmail: string;
  accountType?: "email" | "phone";
  onSelectEmployee: (emp: DirectoryEmployee) => void;
  onClearSelection: () => void;
}

export const EmployeeAutofillSelect = memo(function EmployeeAutofillSelect({
  employees,
  selectedEmployeeEmail,
  accountType = "email",
  onSelectEmployee,
  onClearSelection,
}: EmployeeAutofillSelectProps) {
  const $ui = useAppUiText();
  const [searchQuery, setSearchQuery] = useState("");
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredEmployees = useMemo(() => {
    if (!searchQuery.trim()) return employees;
    const q = searchQuery.toLowerCase().trim();
    return employees.filter((emp) => {
      const name = `${emp.last_name || ""} ${emp.first_name || ""}`.toLowerCase();
      const email = (emp.email || "").toLowerCase();
      const phone = (emp.phone || "").toLowerCase();
      const role = (emp.role || "").toLowerCase();
      const dept = (emp.department || "").toLowerCase();
      const branch = (emp.branch_name || "").toLowerCase();
      const site = (emp.site_name || "").toLowerCase();
      return (
        name.includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        role.includes(q) ||
        dept.includes(q) ||
        branch.includes(q) ||
        site.includes(q)
      );
    });
  }, [employees, searchQuery]);

  const selectedEmployee = useMemo(() => {
    if (!selectedEmployeeEmail) return null;
    const target = selectedEmployeeEmail.toLowerCase().trim();
    return (
      employees.find(
        (e) =>
          (e.email && e.email.toLowerCase() === target) ||
          (e.phone && e.phone.toLowerCase() === target) ||
          e.id === selectedEmployeeEmail
      ) || null
    );
  }, [employees, selectedEmployeeEmail]);

  return (
    <div className="relative" ref={dropdownRef}>
      <label className={`${LABEL} mb-2 flex items-center justify-between gap-2`}>
        <span>{$ui("Autofill from employee")}</span>
        <span className="text-xs font-normal text-[#64748B] dark:text-muted-foreground">
          ({employees.length} {accountType === "phone" ? $ui("with phone") : $ui("with email")})
        </span>
      </label>

      {selectedEmployee ? (
        <div className={`${FIELD} flex items-center justify-between`}>
          <div className="min-w-0 pr-2">
            <p className="truncate text-sm font-semibold">
              {selectedEmployee.last_name} {selectedEmployee.first_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            className="w-5 h-5 flex items-center justify-center rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors cursor-pointer shrink-0"
            title={$ui("Clear selected employee")}
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#64748B]" aria-hidden />
          <input
            type="text"
            value={searchQuery}
            onFocus={() => setIsDropdownOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsDropdownOpen(true);
            }}
            placeholder={
              accountType === "phone"
                ? $ui("Search by name, phone or site")
                : $ui("Search by name, email or branch")
            }
            className={`${FIELD} pl-9 pr-9`}
          />
          <button
            type="button"
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            aria-label={$ui("Autofill from employee")}
            aria-expanded={isDropdownOpen}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-[#64748B] hover:text-foreground"
          >
            <ChevronDown className={`size-4 ${isDropdownOpen ? "rotate-180" : ""}`} aria-hidden />
          </button>
        </div>
      )}

      {isDropdownOpen && !selectedEmployee && (
        <div className="absolute left-0 top-full mt-1.5 w-full bg-white dark:bg-popover rounded-[8px] shadow-lg border border-border py-2 z-50 max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
          <div className="px-3.5 py-1.5 text-[11px] font-bold text-muted-foreground uppercase tracking-wider border-b border-border mb-1 flex items-center justify-between">
            <span>{$ui("Branch Employees")}</span>
            <span className="text-[10px] text-primary dark:text-sky-300 font-semibold">{filteredEmployees.length}{" "}{$ui("Found")}</span>
          </div>
          {filteredEmployees.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-muted-foreground">
              <UserX className="mx-auto mb-1 size-6 text-muted-foreground" aria-hidden />
              {accountType === "phone"
                ? $ui("No branch employees with a valid phone number")
                : $ui("No branch employees with a valid email")}
            </div>
          ) : (
            filteredEmployees.map((emp) => (
              <button
                key={emp.id || emp.email || emp.phone}
                type="button"
                onClick={() => {
                  onSelectEmployee(emp);
                  setIsDropdownOpen(false);
                  setSearchQuery("");
                }}
                className="w-full text-left px-3.5 py-2.5 hover:bg-primary/5 dark:hover:bg-slate-700/60 flex items-center gap-3 transition-colors cursor-pointer border-b border-gray-50 dark:border-slate-700/60 last:border-none"
              >
                <div className="w-8 h-8 rounded-xl bg-primary/10 dark:bg-sky-950/60 text-primary dark:text-sky-300 flex items-center justify-center text-xs font-bold shrink-0">
                  {`${emp.last_name?.[0] || ""}${emp.first_name?.[0] || ""}`.toUpperCase() || "E"}
                </div>
                <div className="flex-1 min-w-0 pr-1">
                  <p className="text-xs font-bold text-foreground truncate">
                    {emp.last_name} {emp.first_name}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                    {accountType === "phone" && emp.phone ? (
                      <span className="text-foreground font-semibold inline-flex items-center gap-1 bg-blue-50/80 dark:bg-sky-950/60 border border-blue-100/80 dark:border-sky-800/60 px-2 py-0.5 rounded-md text-[11px]">
                        <Phone className="size-3 text-primary" aria-hidden />
                        {emp.phone}
                      </span>
                    ) : emp.email ? (
                      <span className="text-foreground inline-flex items-center gap-1">
                        <Mail className="size-3 text-muted-foreground" aria-hidden />
                        {emp.email}
                      </span>
                    ) : emp.phone ? (
                      <span className="text-foreground font-medium inline-flex items-center gap-1">
                        <Phone className="size-3 text-muted-foreground" aria-hidden />
                        {emp.phone}
                      </span>
                    ) : (
                      <span className="text-muted-foreground italic">{$ui("No contact info")}</span>
                    )}
                  </p>
                </div>
                <div className="flex flex-col items-end shrink-0 gap-0.5">
                  <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-blue-50 dark:bg-sky-950/60 text-primary dark:text-sky-300 border border-blue-100 dark:border-sky-800/60 whitespace-nowrap">
                    {emp.branch_name || $ui("Headquarters")}
                  </span>
                  {emp.site_name ? (
                    <span className="text-[9px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded border border-emerald-200 dark:border-emerald-800/60">
                      {emp.site_name}
                    </span>
                  ) : emp.role ? (
                    <span className="text-[9px] text-muted-foreground truncate max-w-[100px]">
                      {emp.role}
                    </span>
                  ) : null}
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
});
