import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useMemo, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import { LeaveHrReviewerCombobox } from "./LeaveHrReviewerCombobox";

interface Props {
  canModify?: boolean;
  employees?: any[];
}

export const LeaveHrReviewerSetting: React.FC<Props> = ({ canModify = true, employees = [] }) => {
  const $ui = useAppUiText();
  const [selectedHrIds, setSelectedHrIds] = useState<string[]>([]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get<string | null>("/reference/leave-hr-reviewers").then((value) => {
      if (!value) {
        setSelectedHrIds([]);
        return;
      }
      let ids: string[] = [];
      try { ids = JSON.parse(value); } catch { ids = value.split(",").map((s) => s.trim()).filter(Boolean); }
      if (Array.isArray(ids)) {
        setSelectedHrIds(ids);
      }
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const { hrCandidates, otherCandidates } = useMemo(() => {
    const hr: any[] = [];
    const other: any[] = [];
    employees.forEach((emp) => {
      const p = `${emp.department || ""} ${emp.position || ""} ${emp.role || ""}`.toLowerCase();
      if (p.includes("hr") && !p.includes("cleaner")) hr.push(emp);
      else other.push(emp);
    });
    return { hrCandidates: hr, otherCandidates: other };
  }, [employees]);

  const selectedEmployees = useMemo(
    () => selectedHrIds.map((id) => employees.find((e) => e.id === id || e.employee_code === id)).filter(Boolean),
    [selectedHrIds, employees]
  );

  const filterMatches = (emp: any) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase().trim();
    const str = `${getLeaveEmployeeName(emp)} ${emp.department || ""} ${emp.position || ""} ${emp.role || ""} ${emp.employee_code || ""}`.toLowerCase();
    return str.includes(q);
  };

  const saveSettings = async (nextIds: string[]) => {
    setSelectedHrIds(nextIds);
    setSavedSuccess(false);
    const names = nextIds
      .map((id) => {
        const emp = employees.find((e) => e.id === id || e.employee_code === id);
        return emp ? getLeaveEmployeeName(emp) : "";
      })
      .filter(Boolean);

    try {
      await api.put("/reference/leave-hr-reviewers", { ids: nextIds, names });
      window.dispatchEvent(new Event("leave_hr_reviewer_updated"));
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2000);
    } catch (err) {
      setSelectedHrIds(selectedHrIds);
      console.error("Error saving HR reviewer:", err);
    }
  };

  const handleToggle = (empId: string) => {
    saveSettings(selectedHrIds.includes(empId) ? selectedHrIds.filter((id) => id !== empId) : [...selectedHrIds, empId]);
  };

  return (
    <div className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div>
        <h3 className="text-xs font-bold text-foreground flex items-center gap-1.5">
          <span>{$ui("HR Reviewer (CC)")}</span>
          {savedSuccess && (
            <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5">
              <i className="ri-check-line" />{$ui("Saved")}</span>
          )}
        </h3>
        <p className="text-[11px] text-muted-foreground">{$ui("Officers reviewing leave CC notifications")}</p>
      </div>

      <div className="relative w-full sm:w-80" ref={dropdownRef}>
        <div
          onClick={() => canModify && setIsOpen((prev) => !prev)}
          className={`w-full min-h-[38px] px-3 py-2 border rounded-xl bg-white flex items-center justify-between gap-1.5 text-xs cursor-pointer shadow-2xs transition-all ${
            isOpen ? "border-primary ring-2 ring-primary/10" : "border-input hover:border-primary/60"
          }`}
        >
          <div className="flex flex-wrap items-center gap-1 min-w-0 py-0.5">
            {selectedEmployees.length === 0 ? (
              <span className="font-semibold text-foreground">{$ui("Auto (Default by Department)")}</span>
            ) : (
              selectedEmployees.map((emp) => (
                <span
                  key={emp.id}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-900 text-primary font-semibold text-[11px]"
                >
                  <span className="w-4 h-4 rounded-full overflow-hidden shrink-0 border border-blue-300 dark:border-blue-800">
                    {emp.avatar_url ? (
                      <img src={emp.avatar_url} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="w-full h-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center text-[7px] font-bold">
                        {$ui(getLeaveEmployeeInitials(emp))}
                      </span>
                    )}
                  </span>
                  <span className="truncate max-w-[90px]">{$ui(getLeaveEmployeeName(emp))}</span>
                  {canModify && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggle(emp.id);
                      }}
                      className="hover:text-red-500 rounded-full p-0.5 transition-colors"
                    >
                      <i className="ri-close-line text-xs" />
                    </button>
                  )}
                </span>
              ))
            )}
          </div>
          <i className={`ri-arrow-${isOpen ? "up" : "down"}-s-line text-muted-foreground text-sm shrink-0`} />
        </div>

        {isOpen && (
          <LeaveHrReviewerCombobox
            search={search}
            setSearch={setSearch}
            selectedHrIds={selectedHrIds}
            onToggle={handleToggle}
            onClear={() => saveSettings([])}
            onClose={() => setIsOpen(false)}
            filteredHr={hrCandidates.filter(filterMatches)}
            filteredOther={otherCandidates.filter(filterMatches)}
          />
        )}
      </div>
    </div>
  );
};
