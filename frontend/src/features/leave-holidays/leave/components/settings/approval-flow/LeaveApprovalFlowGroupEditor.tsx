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
import { LeaveFormShell } from "../../form/LeaveFormShell";
import { LeaveFormSection } from "../../form/LeaveFormSection";
import { Button } from "@/shared/components/ui/button";
import { FieldRow } from "@/features/employees-hr/employees/components/change-status/FieldRow";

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

  const [steps, setSteps] = useState<LeaveApprovalFlowStep[]>(() => {
    if (initialGroup?.steps && initialGroup.steps.length > 0) {
      return initialGroup.steps;
    }
    return [];
  });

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

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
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
    <>
      <LeaveFormShell
        title={initialGroup ? "Edit Leave Approval Flow Group" : "Create Leave Approval Flow Group"}
        onBack={onBack}
        onSubmit={handleSubmit}
        isSuperAdmin={false}
      >
        {/* SECTION 1: Group identity */}
        <LeaveFormSection title="LEAVE APPROVAL FLOW GROUP INFO">
          <div className="space-y-3">
            <FieldRow label={$ui("Flow Name")} required>
              <input
                type="text"
                required
                value={flowName}
                onChange={(e) => setFlowName(e.target.value)}
                placeholder={$ui("e.g. UNI Holding Approval Flow")}
                className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
              />
            </FieldRow>

            <FieldRow label={$ui("Sort Order")} required>
              <input
                type="number"
                required
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value))}
                placeholder="15"
                className="w-full px-3.5 h-[36px] border border-slate-200 dark:border-border rounded-[6px] bg-white dark:bg-background text-foreground text-sm focus:outline-none focus:border-[#0284c7] focus:ring-1 focus:ring-[#0284c7]"
              />
            </FieldRow>
          </div>
        </LeaveFormSection>

        {/* SECTION 2: Scope */}
        <LeaveFormSection title="APPROVAL FLOW INFO">
          <div className="space-y-3">
            <FieldRow label={$ui("Business Unit")}>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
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
                  title={$ui("Refresh Business Units from Org")}
                  className={`w-[36px] h-[36px] shrink-0 flex items-center justify-center rounded-[6px] border border-slate-200 dark:border-border bg-white dark:bg-background text-muted-foreground hover:text-[#0284c7] hover:border-[#0284c7] transition-colors cursor-pointer ${loadingBUs ? "animate-spin text-[#0284c7]" : ""}`}
                >
                  <i className="ri-refresh-line text-sm" />
                </button>
              </div>
            </FieldRow>

            <FieldRow label={$ui("Site")}>
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0">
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
                  title={$ui("Refresh sites from Org")}
                  className={`w-[36px] h-[36px] shrink-0 flex items-center justify-center rounded-[6px] border border-slate-200 dark:border-border bg-white dark:bg-background text-muted-foreground hover:text-[#0284c7] hover:border-[#0284c7] transition-colors cursor-pointer ${loadingSites ? "animate-spin text-[#0284c7]" : ""}`}
                >
                  <i className="ri-refresh-line text-sm" />
                </button>
              </div>
            </FieldRow>

            <FieldRow label={$ui("Department")}>
              <OrgMultiSelectDropdown
                value={selectedDepts}
                options={orgDepartments}
                onChange={setSelectedDepts}
                placeholder={$ui("Select")}
              />
            </FieldRow>

            <FieldRow label={$ui("Position")}>
              <OrgMultiSelectDropdown
                value={selectedPositions}
                options={orgPositions}
                onChange={setSelectedPositions}
                placeholder={$ui("Select")}
              />
            </FieldRow>

            <FieldRow label={$ui("Employee Type")}>
              <OrgMultiSelectDropdown
                value={selectedEmpTypes}
                options={employeeTypes}
                onChange={setSelectedEmpTypes}
                placeholder={$ui("Select")}
              />
            </FieldRow>
          </div>
        </LeaveFormSection>

        {/* SECTION 3: Steps + Apply To */}
        <LeaveFormSection title="APPROVAL STEPS">
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-muted text-foreground font-bold border-b border-border">
                  <tr>
                    <th className="whitespace-nowrap py-3 px-4 w-12 text-center">{$ui("No.")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-40">{$ui("Approval condition")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-32">{$ui("Flow title")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-[10rem]">{$ui("Flow Type")}</th>
                    <th className="whitespace-nowrap py-3 px-4">{$ui("Description")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-24">{$ui("Condition")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-16 text-center">{$ui("Step")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-[7.75rem]">{$ui("Expired hours")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-[7.75rem] text-center">{$ui("Display in print")}</th>
                    <th className="whitespace-nowrap py-3 px-4 w-20 text-center">
                      <button
                        type="button"
                        onClick={handleOpenAddStep}
                        className="text-primary hover:text-primary/70 transition-colors p-0.5 cursor-pointer"
                        title={$ui("Add flow step")}
                      >
                        <i className="ri-add-circle-line text-base font-bold" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border bg-white">
                  {steps.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-6 text-center text-muted-foreground text-xs italic">{$ui("No records found")}</td>
                    </tr>
                  ) : (
                    steps.map((st, idx) => (
                      <tr key={st.id || idx} className="hover:bg-accent text-foreground transition-colors">
                        <td className="py-3 px-4 text-center text-muted-foreground font-medium">{idx + 1}</td>
                        <td className="py-3 px-4 text-foreground font-bold text-xs">
                          {idx === 0 ? "" : (st.flowType?.toLowerCase().includes("hr") || st.description?.toLowerCase().includes("hr") || st.approvalCondition === "CC" || st.conditionPrefix === "CC" ? $ui("CC") : (st.conditionPrefix || st.approvalCondition || $ui("OR")))}
                        </td>
                        <td className="py-3 px-4 text-foreground">{st.flowTitle || $ui("Notified to")}</td>
                        <td className="py-3 px-4 text-foreground">{st.flowType || $ui("Employee")}</td>
                        <td className="py-3 px-4">
                          <span className="inline-block px-2.5 py-0.5 rounded bg-muted text-foreground text-xs font-normal border border-border">
                            {st.description}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-foreground font-medium">{st.condition || ">=0"}</td>
                        <td className="py-3 px-4 text-center text-foreground font-medium">{st.step || 1}</td>
                        <td className="py-3 px-4 text-muted-foreground">{st.expiredHours || ""}</td>
                        <td className="py-3 px-4 text-center">
                          {st.displayInPrint ? (
                            <i className="ri-check-line text-muted-foreground font-bold text-sm" />
                          ) : null}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditStep(idx)}
                              className="text-muted-foreground hover:text-primary p-1 transition-colors cursor-pointer"
                              title={$ui("Edit step")}
                            >
                              <i className="ri-pencil-line text-xs" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStep(idx)}
                              className="text-muted-foreground hover:text-rose-600 p-1 transition-colors cursor-pointer"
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

            {/* Apply To footer */}
            <div className="px-4 py-3 bg-muted/40 border border-border rounded-xl flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <span className="font-bold text-foreground">{$ui("Apply To:")}</span>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-foreground font-bold">{$ui("Site")}</span>
                {selectedSites.length === 0 ? (
                  <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{$ui("All")}</span>
                ) : (
                  selectedSites.map((s) => (
                    <span key={s} className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {s}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-foreground font-bold">{$ui("Department")}</span>
                {selectedDepts.length === 0 ? (
                  <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{$ui("All")}</span>
                ) : (
                  selectedDepts.map((d) => (
                    <span key={d} className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {d}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-foreground font-bold">{$ui("Position")}</span>
                {selectedPositions.length === 0 ? (
                  <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{$ui("All")}</span>
                ) : (
                  selectedPositions.map((p) => (
                    <span key={p} className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {p}
                    </span>
                  ))
                )}
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-foreground font-bold">{$ui("Employee Type")}</span>
                {selectedEmpTypes.length === 0 ? (
                  <span className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{$ui("All")}</span>
                ) : (
                  selectedEmpTypes.map((et) => (
                    <span key={et} className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                      {et}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
        </LeaveFormSection>

        {/* Footer Actions — matches Change Status Save / Discard */}
        <div className="pt-3 border-t border-border flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm">
            <i className="ri-save-line text-base" />
            <span>{$ui("Save")}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={onBack}
            className="min-w-[12.5rem] px-6 text-sm font-semibold shadow-sm bg-muted hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <i className="ri-close-line text-base" />
            <span>{$ui("Discard")}</span>
          </Button>
        </div>
      </LeaveFormShell>

      {/* The step dialog renders its own portal, so it lives outside the shell's <form>. */}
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
    </>
  );
};
