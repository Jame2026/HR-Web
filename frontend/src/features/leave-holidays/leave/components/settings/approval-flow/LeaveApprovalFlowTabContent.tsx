import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import React, { useState, useEffect, useMemo, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { useBranchScope } from "@/context/BranchContext";
import type { Employee } from "@/features/leave-holidays/leave/types";
import {
  type LeaveApprovalFlowGroup,
  type LeaveApprovalFlowStep,
  getLeaveApprovalGroups,
  saveLeaveApprovalGroup,
  deleteLeaveApprovalGroup,
  fetchLeaveApprovalGroupsFromDb,
} from "../../../services/leaveApprovalGroupService";
import { LeaveApprovalFlowStepModal } from "./LeaveApprovalFlowStepModal";
import { LeaveApprovalFlowGroupEditor } from "./LeaveApprovalFlowGroupEditor";
import { SettingsActionMenu } from "../SettingsActionMenu";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";

interface UnitOption {
  id: string;
  name: string;
  company_name?: string | null;
  is_site?: boolean;
  branch_id?: string;
}

interface LeaveApprovalFlowTabContentProps {
  canModify?: boolean;
  employees?: any[];
}

export const LeaveApprovalFlowTabContent: React.FC<LeaveApprovalFlowTabContentProps> = ({
  canModify = true,
  employees: propEmployees = [],
}) => {
  const $ui = useAppUiText();
  const { branches: scopeBranches } = useBranchScope();

  // Navigation state for Create / Edit Leave Approval Flow Group
  const [activeEditorGroup, setActiveEditorGroup] = useState<LeaveApprovalFlowGroup | null | "new">(null);
  const [groups, setGroups] = useState<LeaveApprovalFlowGroup[]>([]);
  const [searchGroupQuery, setSearchGroupQuery] = useState("");

  const loadGroups = useCallback(() => {
    setGroups(getLeaveApprovalGroups());
    fetchLeaveApprovalGroupsFromDb().then((dbGroups) => {
      setGroups(dbGroups);
    });
  }, []);

  useEffect(() => {
    loadGroups();
    const handleUpdate = () => {
      setGroups(getLeaveApprovalGroups());
    };
    window.addEventListener("leave_approval_groups_updated", handleUpdate);
    return () => window.removeEventListener("leave_approval_groups_updated", handleUpdate);
  }, [loadGroups]);

  // 1. Available business units / branches & sites
  const [fetchedBranches, setFetchedBranches] = useState<UnitOption[]>([]);
  const [fetchedSites, setFetchedSites] = useState<UnitOption[]>([]);

  // Consolidate all available units (from scope, DB fetch, or fallback)
  const availableUnits = useMemo<UnitOption[]>(() => {
    const list: UnitOption[] = [];
    const seen = new Set<string>();

    // 1. From scopeBranches
    if (scopeBranches && scopeBranches.length > 0) {
      for (const b of scopeBranches) {
        if (!seen.has(b.id)) {
          seen.add(b.id);
          list.push({
            id: b.id,
            name: b.name,
            company_name: b.name,
            is_site: Boolean(b.is_site),
            branch_id: b.branch_id,
          });
        }
      }
    }

    // 2. From direct fetchedBranches
    for (const fb of fetchedBranches) {
      if (!seen.has(fb.id)) {
        seen.add(fb.id);
        list.push(fb);
      }
    }

    // 3. From direct fetchedSites
    for (const fs of fetchedSites) {
      if (!seen.has(fs.id)) {
        seen.add(fs.id);
        list.push(fs);
      }
    }

    return list;
  }, [scopeBranches, fetchedBranches, fetchedSites]);

  // Initial selection: prefer URL param (?unit=...), UNI Holding or first unit
  const defaultUnitId = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlUnit = params.get("unit") || params.get("unit_id") || params.get("branch_id");
      if (urlUnit) {
        const found = availableUnits.find((u) => u.id === urlUnit || u.id === `site:${urlUnit}`);
        if (found) return found.id;
      }
    } catch {
      // ignore
    }

    const uni = availableUnits.find(
      (u) =>
        /uni/i.test(u.name) ||
        (u.company_name && /uni/i.test(u.company_name)) ||
        /noble/i.test(u.name)
    );
    return uni ? uni.id : availableUnits[0]?.id || "";
  }, [availableUnits]);

  const [selectedUnitId, setSelectedUnitIdState] = useState<string>(defaultUnitId);


  useEffect(() => {
    if (!selectedUnitId && defaultUnitId) {
      setSelectedUnitIdState(defaultUnitId);
    }
  }, [selectedUnitId, defaultUnitId]);

  const [savedToast, setSavedToast] = useState<string | null>(null);

  // 3. Employees list
  const [dbEmployees, setDbEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    let cancelled = false;
    const loadReferences = async () => {
      try {
        const [branches, locations, employees] = await Promise.all([
          api.get<Array<{ id: string; name: string; company_name?: string | null }>>("/reference/branches"),
          api.get<Array<{ id: string; name: string; branch_id?: string | null }>>("/reference/work-locations"),
          api.get<Employee[]>("/employees/approval-options"),
        ]);
        if (cancelled) return;
        setFetchedBranches(branches.map((branch) => ({
          id: branch.id,
          name: branch.name,
          company_name: branch.company_name || branch.name,
          is_site: false,
        })));
        setFetchedSites(locations.map((location) => ({
          id: `site:${location.id}`,
          name: location.name,
          company_name: location.name,
          is_site: true,
          branch_id: location.branch_id || undefined,
        })));
        setDbEmployees(employees);
      } catch (error) {
        console.error("Failed to load leave approval references:", error);
      }
    };
    void loadReferences();
    return () => { cancelled = true; };
  }, []);

  const allEmployees = useMemo<Employee[]>(() => {
    if (dbEmployees.length > 0) return dbEmployees;
    if (propEmployees.length > 0) return propEmployees as Employee[];
    return [];
  }, [dbEmployees, propEmployees]);

  // Step modal operations for adding / editing steps directly in any card
  const [activeStepCardGroup, setActiveStepCardGroup] = useState<LeaveApprovalFlowGroup | null>(null);
  const [editingCardStepIndex, setEditingCardStepIndex] = useState<number | null>(null);
  const [isStepModalOpen, setIsStepModalOpen] = useState(false);

  const handleOpenAddStepToGroup = (group: LeaveApprovalFlowGroup) => {
    setActiveStepCardGroup(group);
    setEditingCardStepIndex(null);
    setIsStepModalOpen(true);
  };

  const handleOpenEditStepInGroup = (group: LeaveApprovalFlowGroup, idx: number) => {
    setActiveStepCardGroup(group);
    setEditingCardStepIndex(idx);
    setIsStepModalOpen(true);
  };

  const handleDeleteStepFromGroup = async (group: LeaveApprovalFlowGroup, idx: number) => {
    const currentSteps = group.steps || [];
    const next: LeaveApprovalFlowStep[] = currentSteps
      .filter((_, i) => i !== idx)
      .map((st, i) => ({
        ...st,
        conditionPrefix:
          i === 0
            ? ""
            : st.conditionPrefix === "AND" || st.approvalCondition === "AND"
            ? "AND"
            : "OR",
      }));

    const updatedGroup: LeaveApprovalFlowGroup = {
      ...group,
      steps: next,
    };

    if (!(await saveLeaveApprovalGroup(updatedGroup))) {
      toast(appUiText("Save failed"), appUiText("Could not save the approval flow. Please try again."), "error");
      return;
    }
    loadGroups();
    setSavedToast(`Updated steps for "${group.flowName}".`);
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSaveStepModal = async (step: LeaveApprovalFlowStep) => {
    if (!activeStepCardGroup) return;
    const currentSteps = activeStepCardGroup.steps || [];
    let next: LeaveApprovalFlowStep[];
    if (editingCardStepIndex !== null && editingCardStepIndex >= 0 && editingCardStepIndex < currentSteps.length) {
      next = currentSteps.map((s, idx) => (idx === editingCardStepIndex ? step : s));
    } else {
      next = [...currentSteps, step];
    }
    next = next.map((st, i) => ({
      ...st,
      conditionPrefix:
        i === 0
          ? ""
          : st.conditionPrefix === "AND" || st.approvalCondition === "AND"
          ? "AND"
          : "OR",
    }));

    const updatedGroup: LeaveApprovalFlowGroup = {
      ...activeStepCardGroup,
      steps: next,
    };

    if (!(await saveLeaveApprovalGroup(updatedGroup))) {
      toast(appUiText("Save failed"), appUiText("Could not save the approval flow. Please try again."), "error");
      return;
    }
    loadGroups();
    setIsStepModalOpen(false);
    setActiveStepCardGroup(null);
    setEditingCardStepIndex(null);
    setSavedToast(`Updated steps for "${updatedGroup.flowName}".`);
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleSaveGroupFromEditor = async (saved: LeaveApprovalFlowGroup) => {
    if (!(await saveLeaveApprovalGroup(saved))) {
      toast(appUiText("Save failed"), appUiText("Could not save the approval flow. Please try again."), "error");
      return;
    }
    setActiveEditorGroup(null);
    loadGroups();
    setSavedToast(`Saved approval flow group "${saved.flowName}".`);
    setTimeout(() => setSavedToast(null), 3000);
  };

  const handleDeleteGroup = async (id: string, name: string) => {
    if (await confirmAction(appUiText("Delete approval flow group \"{{value0}}\"?", { value0: (name) }))) {
      if (!(await deleteLeaveApprovalGroup(id))) {
        toast(appUiText("Delete failed"), appUiText("Could not delete the approval flow. Please try again."), "error");
        return;
      }
      loadGroups();
      setSavedToast(`Deleted approval flow "${name}".`);
      setTimeout(() => setSavedToast(null), 3000);
    }
  };

  // Filter groups
  const filteredGroups = useMemo(() => {
    if (!searchGroupQuery.trim()) return groups;
    const q = searchGroupQuery.toLowerCase().trim();
    return groups.filter((g) => {
      const matchName = g.flowName?.toLowerCase().includes(q);
      const matchBU = g.businessUnit?.some((b) => b.toLowerCase().includes(q));
      const matchSite = g.site?.some((s) => s.toLowerCase().includes(q));
      const matchDept = g.department?.some((d) => d.toLowerCase().includes(q));
      const matchPos = (g.position || g.designation)?.some((p) => p.toLowerCase().includes(q));
      const matchEmpType = g.employeeType?.some((t) => t.toLowerCase().includes(q));
      const matchSteps = g.steps?.some(
        (st) =>
          st.description.toLowerCase().includes(q) ||
          st.flowTitle.toLowerCase().includes(q) ||
          st.flowType.toLowerCase().includes(q)
      );
      return matchName || matchBU || matchSite || matchDept || matchPos || matchEmpType || matchSteps;
    });
  }, [groups, searchGroupQuery]);

  // If in editor view, show Create / Edit Leave Approval Flow Group
  if (activeEditorGroup) {
    return (
      <LeaveApprovalFlowGroupEditor
        initialGroup={activeEditorGroup === "new" ? null : activeEditorGroup}
        onSave={handleSaveGroupFromEditor}
        onBack={() => setActiveEditorGroup(null)}
        employees={allEmployees}
      />
    );
  }

  return (
    <div className="space-y-4 font-sans pb-10">
      {/* Toast Notification */}
      {savedToast && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom-3 duration-150">
          <i className="ri-checkbox-circle-fill text-emerald-600 text-sm" />
          <span>{savedToast}</span>
        </div>
      )}

      {/* Controls Bar: search on the left, Add button on the right — same as the sibling tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
          <input
            type="text"
            placeholder={$ui("Search BUs, sites, designations...")}
            value={searchGroupQuery}
            onChange={(e) => setSearchGroupQuery(e.target.value)}
            className="w-full pl-8 pr-8 py-2 bg-white border border-input rounded-xl text-xs focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 shadow-2xs transition-all"
          />
          {searchGroupQuery && (
            <button
              type="button"
              onClick={() => setSearchGroupQuery("")}
              aria-label={$ui("Clear search")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground w-4 h-4 rounded-full flex items-center justify-center cursor-pointer text-xs"
            >
              <i className="ri-close-line" />
            </button>
          )}
        </div>

        {canModify && (
          <Button
            type="button"
            size="sm"
            onClick={() => setActiveEditorGroup("new")}
            className="text-xs font-semibold gap-1.5"
          >
            <AppIcon className="ri-add-line size-4" />
            <span>{$ui("Add Leave Approval Flow")}</span>
          </Button>
        )}
      </div>

      {/* Cards List: Each Leave Approval Flow is a Card matching Image 1 */}
      {filteredGroups.length === 0 ? (
        <div className="bg-white rounded-xl border border-border shadow-xs p-12 text-center space-y-2">
          <i className="ri-inbox-line text-2xl text-slate-300 block" />
          <p className="text-xs font-semibold text-foreground">
            {searchGroupQuery.trim()
              ? $ui("No leave approval flows match your search.")
              : $ui("No leave approval flows configured yet.")}
          </p>
          {searchGroupQuery.trim() ? (
            <button
              type="button"
              onClick={() => setSearchGroupQuery("")}
              className="text-xs text-primary hover:underline font-bold cursor-pointer"
            >
              {$ui("Clear search")}
            </button>
          ) : canModify ? (
            <Button type="button" size="sm" onClick={() => setActiveEditorGroup("new")} className="text-xs font-semibold gap-1.5">
              <AppIcon className="ri-add-line size-4" />
              <span>{$ui("Create Approval Flow")}</span>
            </Button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          {filteredGroups.map((group) => {
            const stepsList = group.steps || [];
            return (
              <div
                key={group.id}
                className="bg-white rounded-xl border border-border shadow-xs overflow-hidden"
              >
                {/* Card Header (≡ Flow Name on left, BU & Site badges, Edit / Delete on right) */}
                <div className="px-4 py-3 bg-white flex items-center justify-between border-b border-border flex-wrap gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <i className="ri-flow-chart text-primary text-sm" />
                    <span className="text-xs sm:text-sm font-bold text-foreground uppercase tracking-wide">
                      {group.flowName}
                    </span>

                    {/* Scope badges share one shape; only the BUs keep the accent tint */}
                    {group.businessUnit && group.businessUnit.length > 0 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-primary/5 text-primary dark:bg-primary/15 border border-primary/20">
                        <i className="ri-building-line text-xs" />
                        <span>{$ui("BU:")}{" "}{group.businessUnit.join(", ")}</span>
                      </span>
                    )}

                    {group.site && group.site.length > 0 && !group.site.includes("All") && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-muted text-muted-foreground border border-border">
                        <i className="ri-map-pin-line text-xs" />
                        <span>{$ui("Site:")}{" "}{group.site.join(", ")}</span>
                      </span>
                    )}

                    {group.department && group.department.length > 0 && !group.department.includes("All") && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-medium bg-muted text-muted-foreground border border-border">
                        <i className="ri-community-line text-xs" />
                        <span>{$ui("Dept:")}{" "}{group.department.join(", ")}</span>
                      </span>
                    )}
                  </div>

                  {canModify && (
                    <div className="flex items-center gap-2">
                      <SettingsActionMenu
                        menuId={`approval-flow-action-menu-${group.id}`}
                        triggerTitle={$ui("Actions")}
                        actionLabel={`${$ui("Approval Flow")} ${$ui("Actions")}`}
                        header={
                          <span className="font-extrabold text-xs text-foreground truncate max-w-[150px]">
                            {group.flowName}
                          </span>
                        }
                        items={[
                          {
                            key: "edit",
                            label: $ui("Edit Flow Group"),
                            icon: "ri-edit-line",
                            tone: "indigo",
                            onSelect: () => setActiveEditorGroup(group),
                          },
                          {
                            key: "delete",
                            label: $ui("Delete Flow Group"),
                            icon: "ri-delete-bin-line",
                            tone: "rose",
                            destructive: true,
                            onSelect: () => handleDeleteGroup(group.id, group.flowName),
                          },
                        ]}
                        dividerBeforeKey="delete"
                      />
                    </div>
                  )}
                </div>

                {/* Card Table (Exact Columns & Style from Image 1) */}
                <div className="overflow-x-auto">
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
                        {canModify && (
                          <th className="whitespace-nowrap py-3 px-4 w-20 text-center">
                            <button
                              type="button"
                              onClick={() => handleOpenAddStepToGroup(group)}
                              className="text-primary hover:text-primary/70 transition-colors p-0.5 cursor-pointer"
                              title={$ui("Add Step")}
                            >
                              <i className="ri-add-circle-line text-base font-bold" />
                            </button>
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-white">
                      {stepsList.length === 0 ? (
                        <tr>
                          <td colSpan={10} className="py-6 text-center text-muted-foreground text-xs italic">{$ui("No approval steps configured. Click the + button above to add steps.")}</td>
                        </tr>
                      ) : (
                        stepsList.map((step, idx) => (
                          <tr
                            key={step.id || idx}
                            className="hover:bg-accent text-foreground transition-colors"
                          >
                            <td className="py-3 px-4 text-center text-muted-foreground font-medium">
                              {idx + 1}
                            </td>
                            <td className="py-3 px-4 text-foreground font-bold text-xs">
                              {idx === 0 ? "" : (step.flowType?.toLowerCase().includes("hr") || step.description?.toLowerCase().includes("hr") || step.approvalCondition === "CC" || step.conditionPrefix === "CC" ? $ui("CC") : (step.conditionPrefix || step.approvalCondition || $ui("OR")))}
                            </td>
                            <td className="py-3 px-4 text-foreground">
                              {step.flowTitle || $ui("Notified to")}
                            </td>
                            <td className="py-3 px-4 text-foreground">
                              {step.flowType || $ui("Employee")}
                            </td>
                            <td className="py-3 px-4">
                              <span className="inline-block px-2.5 py-0.5 rounded bg-muted text-foreground text-xs font-normal border border-border">
                                {step.description}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-foreground font-medium">
                              {step.condition || ">=0"}
                            </td>
                            <td className="py-3 px-4 text-center text-foreground font-medium">
                              {step.step || 1}
                            </td>
                            <td className="py-3 px-4 text-muted-foreground">
                              {step.expiredHours || ""}
                            </td>
                            <td className="py-3 px-4 text-center">
                              {step.displayInPrint ? (
                                <i className="ri-check-line text-muted-foreground font-bold text-sm" />
                              ) : null}
                            </td>
                            {canModify && (
                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end">
                                  <SettingsActionMenu
                                    menuId={`approval-step-action-menu-${group.id}-${idx}`}
                                    triggerVariant="icon"
                                    triggerIcon="ri-more-2-fill"
                                    triggerTitle={$ui("Actions")}
                                    actionLabel={`${$ui("Step")} ${$ui("Actions")}`}
                                    header={
                                      <span className="font-extrabold text-xs text-foreground">
                                        {$ui("Step")} {step.step || idx + 1}
                                      </span>
                                    }
                                    items={[
                                      {
                                        key: "edit",
                                        label: $ui("Edit step"),
                                        icon: "ri-edit-line",
                                        tone: "indigo",
                                        onSelect: () => handleOpenEditStepInGroup(group, idx),
                                      },
                                      {
                                        key: "delete",
                                        label: $ui("Delete step"),
                                        icon: "ri-delete-bin-line",
                                        tone: "rose",
                                        destructive: true,
                                        onSelect: () => handleDeleteStepFromGroup(group, idx),
                                      },
                                    ]}
                                    dividerBeforeKey="delete"
                                  />
                                </div>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Card Footer: Apply To (Matching Image 1) */}
                <div className="px-4 py-3 bg-muted/40 border-t border-border flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span className="font-bold text-foreground">{$ui("Apply To:")}</span>

                  {/* Sites */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-foreground font-bold">{$ui("Site")}</span>
                    {group.site && group.site.length > 0 ? (
                      group.site.map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border"
                        >
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border">{$ui("All")}</span>
                    )}
                  </div>

                  {/* Department */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-foreground font-bold">{$ui("Department")}</span>
                    {group.department && group.department.length > 0 ? (
                      group.department.map((d) => (
                        <span
                          key={d}
                          className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border"
                        >
                          {d}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border">{$ui("All")}</span>
                    )}
                  </div>

                  {/* Position */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-foreground font-bold">{$ui("Position")}</span>
                    {(group.position || group.designation) && (group.position || group.designation)!.length > 0 ? (
                      (group.position || group.designation)!.map((p) => (
                        <span
                          key={p}
                          className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border"
                        >
                          {p}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border">{$ui("All")}</span>
                    )}
                  </div>

                  {/* Employee Type */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-foreground font-bold">{$ui("Employee Type")}</span>
                    {group.employeeType && group.employeeType.length > 0 ? (
                      group.employeeType.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border"
                        >
                          {t}
                        </span>
                      ))
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-[11px] border border-border">{$ui("All")}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Step Modal for Adding / Editing a step in any card */}
      {isStepModalOpen && activeStepCardGroup && (
        <LeaveApprovalFlowStepModal
          isOpen={isStepModalOpen}
          onClose={() => {
            setIsStepModalOpen(false);
            setActiveStepCardGroup(null);
            setEditingCardStepIndex(null);
          }}
          onSave={handleSaveStepModal}
          initialStep={
            editingCardStepIndex !== null && activeStepCardGroup.steps
              ? activeStepCardGroup.steps[editingCardStepIndex]
              : null
          }
          stepIndex={
            editingCardStepIndex !== null && activeStepCardGroup.steps
              ? activeStepCardGroup.steps[editingCardStepIndex].step
              : (activeStepCardGroup.steps?.length || 0) + 1
          }
          employees={allEmployees}
        />
      )}
    </div>
  );
};
