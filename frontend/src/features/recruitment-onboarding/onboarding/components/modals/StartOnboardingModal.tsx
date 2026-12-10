import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { EmployeeOption } from "../../types";
import { initials } from "../../onboardingUtils";
import { StartOnboardingRequirementsPicker } from "./StartOnboardingRequirementsPicker";

interface StartOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  startEmployeeId: string;
  setStartEmployeeId: (id: string) => void;
  empSearch: string;
  setEmpSearch: (q: string) => void;
  filteredEligibleEmployees: EmployeeOption[];
  eligibleCount: number;
  starting: boolean;
  selectedDocNames?: string[];
  setSelectedDocNames?: React.Dispatch<React.SetStateAction<string[]>>;
  onSubmit: (e: React.SubmitEvent<HTMLFormElement>) => Promise<void>;
}

export const StartOnboardingModal = memo(function StartOnboardingModal({
  isOpen,
  onClose,
  startEmployeeId,
  setStartEmployeeId,
  empSearch,
  setEmpSearch,
  filteredEligibleEmployees,
  eligibleCount,
  starting,
  selectedDocNames,
  setSelectedDocNames,
  onSubmit,
}: StartOnboardingModalProps) {
  const $ui = useAppUiText();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-xs" onClick={onClose} />
      <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-8 shadow-2xl animate-in zoom-in-95 duration-150 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-extrabold text-foreground">{$ui("Start New Hire Onboarding")}</h3>
            <p className="text-xs text-muted-foreground mt-0.5">{$ui("Select an employee to initiate the 4-stage onboarding checklist workflow")}</p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-accent flex items-center justify-center text-muted-foreground cursor-pointer"
          >
            <i className="ri-close-line text-lg" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">{$ui("Search New Hire Employee *")}</label>
            <div className="relative mb-2">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
              <input
                type="text"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder={$ui("Filter by name, role, department...")}
                className="w-full pl-8 pr-7 py-2 bg-muted border border-border rounded-xl text-xs text-foreground font-medium focus:bg-white focus:outline-none focus:border-primary"
              />
            </div>

            {/* Eligible Employees Picker List */}
            <div className="border border-border rounded-2xl max-h-56 overflow-y-auto divide-y divide-border bg-muted">
              {filteredEligibleEmployees.map((emp) => {
                const isSelected = startEmployeeId === emp.id;
                return (
                  <div
                    key={emp.id}
                    onClick={() => setStartEmployeeId(emp.id)}
                    className={`p-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      isSelected ? "bg-primary/10 text-primary" : "hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-xl bg-white border border-border text-primary font-bold text-xs flex items-center justify-center shrink-0">
                        {initials(emp.first_name, emp.last_name)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-xs text-foreground truncate">
                            {emp.last_name} {emp.first_name}
                          </p>
                          {emp.branches?.name && (
                            <span className="px-1.5 py-0.5 rounded bg-muted text-foreground font-semibold text-[9px] shrink-0">
                              {emp.branches.name}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground truncate">
                          {emp.role || $ui("Team Member")}{" "}{$ui("&middot;")}{" "}{emp.department || $ui("General")}
                        </p>
                      </div>
                    </div>
                    {isSelected && <i className="ri-checkbox-circle-fill text-primary text-base" />}
                  </div>
                );
              })}

              {filteredEligibleEmployees.length === 0 && (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  {eligibleCount === 0
                    ? $ui("All employees already have onboarding journeys initialized.")
                    : $ui("No eligible new hires match your search query.")}
                </div>
              )}
            </div>
          </div>

          {selectedDocNames && setSelectedDocNames && (
            <StartOnboardingRequirementsPicker
              selectedDocNames={selectedDocNames}
              setSelectedDocNames={setSelectedDocNames}
            />
          )}

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-bold text-muted-foreground hover:text-foreground hover:bg-accent rounded-xl transition-colors cursor-pointer"
            >{$ui("Cancel")}</button>
            <button
              type="submit"
              disabled={!startEmployeeId || starting}
              className="px-5 py-2.5 bg-primary hover:bg-primary text-primary-foreground text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
            >
              {starting ? $ui("Starting...") : $ui("Start Onboarding Journey")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});
