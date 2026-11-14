import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "@/features/leave-holidays/leave/types";
import type {
  LeaveApprovalFlowGroup,
  LeaveApprovalFlowStep,
} from "../../../services/leaveApprovalGroupService";
import { LeaveApprovalFlowStepModal } from "./LeaveApprovalFlowStepModal";
import { OrgMultiSelectDropdown, type DropdownOption } from "./OrgMultiSelectDropdown";

interface LeaveApprovalFlowGroupEditorProps {
  initialGroup?: LeaveApprovalFlowGroup | null;
  onSave: (group: LeaveApprovalFlowGroup) => void;
  onBack: () => void;
  sites?: DropdownOption[];
  departments?: string[];
  positions?: string[];
  designations?: string[];
  employeeTypes?: string[];
  employees?: any[];
}


export const LeaveApprovalFlowGroupEditor: React.FC<LeaveApprovalFlowGroupEditorProps> = ({
  initialGroup,
  onSave,
  onBack,
  sites,
  departments,
  positions,
  designations,
  employeeTypes = ["All", "Full-Time", "Part-Time", "Probation", "Internship", "Contract"],
  employees: propEmployees = [],
}) => {
  const $ui = useAppUiText();
  const [flowName, setFlowName] = useState(initialGroup?.flowName || "");
  const [sortOrder, setSortOrder] = useState<number>(initialGroup?.sortOrder ?? 15);
  const [selectedBUs, setSelectedBUs] = useState<string[]>(initialGroup?.businessUnit || []);
  const [selectedSites, setSelectedSites] = useState<string[]>(initialGroup?.site || []);
  const [selectedDepts, setSelectedDepts] = useState<string[]>(initialGroup?.department || []);
  const [selectedPositions, setSelectedPositions] = useState<string[]>(
    initialGroup?.position || initialGroup?.designation || []
  );
  const [selectedEmpTypes, setSelectedEmpTypes] = useState<string[]>(initialGroup?.employeeType || []);

  // Steps table (Exact UI from Screenshot 3)
  const [steps, setSteps] = useState<LeaveApprovalFlowStep[]>(() => {
    if (initialGroup?.steps && initialGroup.steps.length > 0) {
      return initialGroup.steps;
    }
    return [];
  });

  // Modal state (Exact modal from Screenshot 4)
  const [isStepModalOpen, setIsStepModalOpen] = useState(false);
  const [editingStepIndex, setEditingStepIndex] = useState<number | null>(null);

  const [orgBusinessUnits, setOrgBusinessUnits] = useState<DropdownOption[]>([]);
  const [loadingBUs, setLoadingBUs] = useState(false);
  const [orgSites, setOrgSites] = useState<DropdownOption[]>(sites || []);
  const [orgDepartments, setOrgDepartments] = useState<string[]>(departments || []);
  const [orgPositions, setOrgPositions] = useState<string[]>(positions || designations || []);
  const [dbEmployees, setDbEmployees] = useState<Employee[]>([]);
  const [loadingSites, setLoadingSites] = useState(false);

  // Load Business Units directly from branches
  const loadOrgBUs = useCallback(async () => {
    setLoadingBUs(true);
    try {
      const data = await api.get<Array<{ id: string; name: string; company_name: string | null }>>("/reference/branches");

      if (data && data.length > 0) {
        const seen = new Set<string>();
        const buOptions: DropdownOption[] = [{ label: "All Business Units", value: "All" }];

        for (const b of data) {
          const name = (b.company_name || b.name)?.trim();
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            buOptions.push({
              label: name,
              value: name,
            });
          }
        }
        setOrgBusinessUnits(buOptions);
      } else {
        setOrgBusinessUnits([
          { label: "All Business Units", value: "All" },
          { label: "UNI Holding", value: "UNI Holding" },
          { label: "OPS SOLUTIONS CO., LTD", value: "OPS SOLUTIONS CO., LTD" },
          { label: "PINEX AGRO CO., LTD", value: "PINEX AGRO CO., LTD" },
          { label: "UNIQUE NOBLE INVESTMENT CO., LTD", value: "UNIQUE NOBLE INVESTMENT CO., LTD" },
          { label: "PINEX PRO CO., LTD", value: "PINEX PRO CO., LTD" },
        ]);
      }
    } catch {
      // fallback
    } finally {
      setLoadingBUs(false);
    }
  }, []);

  // Load sites directly from Org (work_locations table)
  const loadOrgSites = useCallback(async () => {
    setLoadingSites(true);
    try {
      const data = await api.get<Array<{ id: string; name: string }>>("/reference/work-locations");

      if (data && data.length > 0) {
        const seen = new Set<string>();
        const siteOptions: DropdownOption[] = [{ label: "All Sites", value: "All" }];

        for (const s of data) {
          const name = s.name?.trim();
          if (name && !seen.has(name.toLowerCase())) {
            seen.add(name.toLowerCase());
            siteOptions.push({
              label: name,
              value: name,
            });
          }
        }
        setOrgSites(siteOptions);
      } else {
        setOrgSites([
          { label: "All Sites", value: "All" },
          { label: "UNI Building", value: "UNI Building" },
          { label: "Head Office", value: "Head Office" },
          { label: "KampongThom", value: "KampongThom" },
          { label: "BTB Province", value: "BTB Province" },
        ]);
      }
    } catch {
      // fallback
    } finally {
      setLoadingSites(false);
    }
  }, []);

  // Load departments, positions & full staff from Org
  const loadOrgCategories = useCallback(async () => {
    try {
      const [deptRes, posRes, empRes] = await Promise.all([
        api.get<Array<{ name: string }>>("/reference/departments"),
        api.get<Array<{ name: string }>>("/reference/positions"),
        api.get<Employee[]>("/employees/approval-options"),
      ]);

      if (deptRes.length > 0) {
        const depts = Array.from(new Set(deptRes.map((d) => d.name).filter(Boolean)));
        setOrgDepartments(depts);
      } else {
        setOrgDepartments(["All", "Admin", "HR", "Finance", "Operations", "IT"]);
      }

      if (posRes.length > 0) {
        const pos = Array.from(new Set(posRes.map((p) => p.name).filter(Boolean)));
        setOrgPositions(pos);
      } else {
        setOrgPositions([
          "All",
          "HR & Admin Manager",
          "Business Development Director",
          "Senior HR & Admin Officer",
          "Accountant",
          "Engineer",
        ]);
      }

      if (empRes.length > 0) {
        setDbEmployees(empRes);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadOrgBUs();
    loadOrgSites();
    loadOrgCategories();
  }, [loadOrgBUs, loadOrgSites, loadOrgCategories]);

  // Combine staff
  const allStaff = useMemo<Employee[]>(() => {
    if (dbEmployees.length > 0) return dbEmployees;
    if (propEmployees.length > 0) return propEmployees as Employee[];
    return [];
  }, [dbEmployees, propEmployees]);

  // Step modal open/close/save
  const handleOpenAddStep = () => {
    setEditingStepIndex(null);
    setIsStepModalOpen(true);
  };

  const handleOpenEditStep = (idx: number) => {
    setEditingStepIndex(idx);
    setIsStepModalOpen(true);
  };

  const handleDeleteStep = (idx: number) => {
    setSteps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveStep = (step: LeaveApprovalFlowStep) => {
    setSteps((prev) => {
      if (editingStepIndex !== null && editingStepIndex >= 0 && editingStepIndex < prev.length) {
        return prev.map((s, idx) => (idx === editingStepIndex ? step : s));
      }
      return [...prev, step];
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      id: initialGroup?.id || `group-${Date.now()}`,
      flowName: flowName.trim() || "Leave Approval Flow",
      sortOrder: Number(sortOrder) || 15,
      businessUnit: selectedBUs,
      site: selectedSites,
      department: selectedDepts,
      position: selectedPositions,
      employeeType: selectedEmpTypes,
      steps,
    });
  };

  return (
    <div className="w-full space-y-6 font-sans">
      {/* Header bar (Matching Screenshot 1) */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <h1 className="text-xl sm:text-2xl font-normal text-foreground tracking-tight">
          {initialGroup ? $ui("Edit Leave Approval Flow Group") : $ui("Create Leave Approval Flow Group")}
        </h1>
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-1 rounded bg-[#e2e8f0] hover:bg-[#cbd5e1] text-foreground text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
        >
          <i className="ri-arrow-left-line text-xs" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8 bg-white border border-border p-6 sm:p-8 rounded-2xl shadow-2xs">
        {/* SECTION 1: LEAVE APPROVAL FLOW GROUP INFO (Matching Screenshot 1) */}
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("LEAVE APPROVAL FLOW GROUP INFO")}</h2>

          <div className="space-y-3 max-w-2xl text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Flow Name")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
                placeholder={$ui("e.g. UNI Holding Approval Flow")}
                className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Sort Order")}<span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                placeholder="15"
                className="w-full px-3 py-1.5 border border-input rounded bg-white text-foreground text-xs focus:outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>

        {/* SECTION 2: APPROVAL FLOW INFO (Matching Screenshot 1) */}
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-primary uppercase tracking-wider">{$ui("APPROVAL FLOW INFO")}</h2>

          <div className="space-y-3 max-w-2xl text-xs">
            {/* Business Unit / Company (Specific to their BU) */}
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Business Unit")}</label>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <OrgMultiSelectDropdown
                    value={selectedBUs}
                    options={orgBusinessUnits}
                    onChange={setSelectedBUs}
                    placeholder={$ui("Select Business Unit / Company")}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadOrgBUs()}
                  disabled={loadingBUs}
                  className={`w-[34px] h-[34px] shrink-0 flex items-center justify-center rounded border border-input bg-white text-muted-foreground hover:text-primary hover:border-primary transition-colors cursor-pointer shadow-2xs ${
                    loadingBUs ? "animate-spin text-primary" : ""
                  }`}
                  title={$ui("Refresh Business Units from Org")}
                >
                  <i className="ri-refresh-line text-sm" />
                </button>
              </div>
            </div>

            {/* Site (Select from Org) */}
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Site")}</label>
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <OrgMultiSelectDropdown
                    value={selectedSites}
                    options={orgSites}
                    onChange={setSelectedSites}
                    placeholder={$ui("Select")}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => loadOrgSites()}
                  disabled={loadingSites}
                  className={`w-[34px] h-[34px] shrink-0 flex items-center justify-center rounded border border-input bg-white text-muted-foreground hover:text-primary hover:border-primary transition-colors cursor-pointer shadow-2xs ${
                    loadingSites ? "animate-spin text-primary" : ""
                  }`}
                  title={$ui("Refresh sites from Org")}
                >
                  <i className="ri-refresh-line text-sm" />
                </button>
              </div>
            </div>

            {/* Department */}
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Department")}</label>
              <OrgMultiSelectDropdown
                value={selectedDepts}
                options={orgDepartments}
                onChange={setSelectedDepts}
                placeholder={$ui("Select")}
              />
            </div>

            {/* Position (Replaces Designation) */}
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Position")}</label>
              <OrgMultiSelectDropdown
                value={selectedPositions}
                options={orgPositions}
                onChange={setSelectedPositions}
                placeholder={$ui("Select")}
              />
            </div>

            {/* Employee Type */}
            <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] items-center gap-2">
              <label className="text-foreground font-normal sm:text-right pr-4">{$ui("Employee Type")}</label>
              <OrgMultiSelectDropdown
                value={selectedEmpTypes}
                options={employeeTypes}
                onChange={setSelectedEmpTypes}
                placeholder={$ui("Select")}
              />
            </div>
          </div>

          {/* SECTION 3: STEPS TABLE (Exact UI from Screenshot 3) */}
          <div className="pt-4 space-y-0">
            <div className="w-full overflow-x-auto border border-border rounded-t">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-white border-b border-border text-foreground font-semibold">
                  <tr>
                    <th className="py-2.5 px-3 w-12 text-center">{$ui("No.")}</th>
                    <th className="py-2.5 px-3">{$ui("Approval condition")}</th>
                    <th className="py-2.5 px-3">{$ui("Flow title")}</th>
                    <th className="py-2.5 px-3">{$ui("Flow Type")}</th>
                    <th className="py-2.5 px-3">{$ui("Description")}</th>
                    <th className="py-2.5 px-3">{$ui("Condition")}</th>
                    <th className="py-2.5 px-3">{$ui("Step")}</th>
                    <th className="py-2.5 px-3">{$ui("Expired hours")}</th>
                    <th className="py-2.5 px-3 text-center w-28">{$ui("Display in print")}</th>
                    <th className="py-2.5 px-3 w-16 text-center">
                      <button
                        type="button"
                        onClick={handleOpenAddStep}
                        className="text-primary hover:text-sky-600 transition-transform hover:scale-110 cursor-pointer text-base"
                        title={$ui("Add flow step")}
                      >
                        <i className="ri-add-circle-line" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {steps.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-8 text-center text-muted-foreground font-medium text-xs">{$ui("No records found")}</td>
                    </tr>
                  ) : (
                    steps.map((st, idx) => (
                      <tr
                        key={st.id || idx}
                        className="hover:bg-accent text-foreground transition-colors"
                      >
                        <td className="py-2.5 px-3 text-center text-muted-foreground">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold text-foreground">
                          {idx === 0 ? "" : (st.flowType?.toLowerCase().includes("hr") || st.description?.toLowerCase().includes("hr") || st.approvalCondition === "CC" || st.conditionPrefix === "CC" ? $ui("CC") : (st.conditionPrefix || st.approvalCondition || $ui("OR")))}
                        </td>
                        <td className="py-2.5 px-3">{st.flowTitle || $ui("Notified to")}</td>
                        <td className="py-2.5 px-3">{st.flowType || $ui("Employee")}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2.5 py-0.5 rounded bg-muted text-foreground text-xs font-normal border border-border">
                            {st.description}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-foreground">{st.condition || ">=0"}</td>
                        <td className="py-2.5 px-3 text-foreground">{st.step || 1}</td>
                        <td className="py-2.5 px-3 text-muted-foreground">{st.expiredHours || ""}</td>
                        <td className="py-2.5 px-3 text-center">
                          {st.displayInPrint ? (
                            <i className="ri-check-line text-muted-foreground font-bold text-sm" />
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditStep(idx)}
                              className="text-muted-foreground hover:text-sky-600 cursor-pointer p-0.5"
                              title={$ui("Edit step")}
                            >
                              <i className="ri-edit-line text-xs" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStep(idx)}
                              className="text-muted-foreground hover:text-rose-600 cursor-pointer p-0.5"
                              title={$ui("Delete step")}
                            >
                              <i className="ri-delete-bin-line text-xs" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Apply To Bar (Matching Screenshot 3) */}
            <div className="p-3 bg-muted border border-t-0 border-border rounded-b flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="font-bold text-foreground">{$ui("Apply To:")}</span>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground">{$ui("Site")}</span>
                {selectedSites.length === 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
                ) : (
                  selectedSites.map((s) => (
                    <span key={s} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px] font-normal">
                      {s}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground">{$ui("Department")}</span>
                {selectedDepts.length === 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
                ) : (
                  selectedDepts.map((d) => (
                    <span key={d} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px] font-normal">
                      {d}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground">{$ui("Position")}</span>
                {selectedPositions.length === 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
                ) : (
                  selectedPositions.map((p) => (
                    <span key={p} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px] font-normal">
                      {p}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-foreground">{$ui("Employee Type")}</span>
                {selectedEmpTypes.length === 0 ? (
                  <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px]">{$ui("All")}</span>
                ) : (
                  selectedEmpTypes.map((et) => (
                    <span key={et} className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-foreground text-[10.5px] font-normal">
                      {et}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions (Matching Screenshot 1) */}
        <div className="pt-4 border-t border-border flex items-center gap-2">
          <button
            type="submit"
            className="px-4 py-1.5 rounded bg-primary hover:bg-sky-600 text-primary-foreground text-xs font-medium flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
          >
            <i className="ri-save-line text-xs" />
            <span>{$ui("Save")}</span>
          </button>
          <button
            type="button"
            onClick={onBack}
            className="px-3.5 py-1.5 rounded bg-[#e2e8f0] hover:bg-[#cbd5e1] text-foreground text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
          >
            <i className="ri-close-line text-xs" />
            <span>{$ui("Discard")}</span>
          </button>
        </div>
      </form>

      {/* Step Modal (Exact Modal from Screenshot 4) */}
      {isStepModalOpen && (
        <LeaveApprovalFlowStepModal
          isOpen={isStepModalOpen}
          onClose={() => setIsStepModalOpen(false)}
          onSave={handleSaveStep}
          initialStep={editingStepIndex !== null ? steps[editingStepIndex] : null}
          stepIndex={editingStepIndex !== null ? steps[editingStepIndex].step : steps.length + 1}
          employees={allStaff}
        />
      )}
    </div>
  );
};
