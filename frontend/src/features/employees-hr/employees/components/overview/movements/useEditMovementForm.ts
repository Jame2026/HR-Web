import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../../../types";
import type { EmployeeMovement } from "@/features/employees-hr/status-changes/types";
import { movementEditBaseline, saveMovementInfo } from "./editMovementService";
import { movementSaveMessage } from "@/features/employees-hr/status-changes/services/movementDbSync";
import { toast } from "@/components/Toast";
import { useChangeStatusMasterData } from "../../change-status/useChangeStatusMasterData";
import { changedMovementFields, trackMovementFields, mergeRateItemSettings, useChangeStatusFields } from "../../change-status/useChangeStatusFields";
import { resolveMovementOption } from "../../change-status/changeStatusSubmit";

interface UseEditMovementFormParams {
  open: boolean;
  employee: Employee;
  movement: EmployeeMovement | null;
  onSaved: (m: EmployeeMovement) => void;
  onClose: () => void;
}

export function useEditMovementForm(params: UseEditMovementFormParams) {
  const { open, onSaved, onClose } = params;
  const fields = useChangeStatusFields(open);
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;
  const dirtyBaseline = useRef(new Map<string, unknown>());
  const supervisorId = useRef<string | null>(null);
  const savingRef = useRef(false);
  const context = useRef({ key: "", employee: params.employee, movement: params.movement });
  const key = `${open}|${params.employee.id}|${params.movement?.id || "new"}`;
  if (context.current.key !== key) {
    context.current = { key, employee: params.employee, movement: params.movement };
    dirtyBaseline.current.clear();
  }
  // Freeze both baselines until the dialog is reopened; refreshes must not rebase unsaved edits.
  const { employee, movement } = context.current;
  const initial = useMemo(() => movementEditBaseline(employee, movement), [employee, movement]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [allEmployees, setAllEmployees] = useState<any[]>([]);
  const reloadEmployees = useCallback(() => {
    api.get<any[]>("/employees/approval-options").then(setAllEmployees)
      .catch((error) => console.error("Could not load employees for movement editor:", error));
  }, []);
  const masterData = useChangeStatusMasterData({
    employees: allEmployees, selectedEmployee: employee, bu: fields.bu, site: fields.site,
    division: fields.division, department: fields.department, position: fields.position,
    employeeLevel: fields.employeeLevel, isOpen: open,
  });
  useEffect(() => { if (open) reloadEmployees(); }, [open, reloadEmployees]);

  useEffect(() => {
    if (!open) return;
    const current = fieldsRef.current;
    setErrorMsg(null);
    current.setAttachmentFile(null);
    current.setStatusType(initial.title);
    current.setEffectiveDate(initial.effectiveDate);
    current.setBu(initial.branchId || initial.bu || "");
    current.setSite(initial.workLocationId || initial.site);
    current.setDivision(initial.division || "");
    current.setDepartment(initial.department);
    current.setPosition(initial.position || "");
    current.setEmployeeType(initial.employeeType);
    current.setEmployeeLevel(initial.employeeLevel || "");
    current.setSupervisor(initial.supervisor);
    supervisorId.current = initial.supervisorId || null;
    current.setHeadOfDepartment(initial.headOfDepartment || "");
    current.setHeadOfDepartmentId(initial.headOfDepartmentId || "");
    current.setSalaryType(initial.salaryType || "");
    current.setSalary(initial.salary == null ? "" : String(initial.salary));
    current.setContractType(initial.contractType || "");
    current.setContractStartDate(initial.contractStartDate || "");
    current.setContractEndDate(initial.contractEndDate || "");
    current.setSalaryAfterProbation(initial.salaryAfter == null ? "" : String(initial.salaryAfter));
    current.setSalaryAfterCurrency(initial.salaryAfterCurrency || "USD");
    current.setSalaryAfterFreq(initial.salaryAfterFreq || "Monthly");
    current.setRemark(initial.remarks);
  }, [open, initial]);

  const rateItemSettings = fields.rateItemSettings;
  const rateItemsLoading = fields.rateItemsLoading;
  useEffect(() => {
    if (!open || rateItemsLoading || dirtyBaseline.current.has("rateItems")) return;
    fieldsRef.current.setRateItems(mergeRateItemSettings(rateItemSettings, initial.rateItems || []));
  }, [open, initial, rateItemSettings, rateItemsLoading]);

  const supervisorOptions = useMemo(() => allEmployees.filter((e) => e.id !== employee.id), [allEmployees, employee.id]);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingRef.current) return;
    if (!fields.statusType) return setErrorMsg("Please select a status type.");
    savingRef.current = true;
    setSaving(true);
    setErrorMsg(null);
    try {
      const dirty = changedMovementFields(fields, dirtyBaseline.current);
      if (dirtyBaseline.current.has("supervisor") && supervisorId.current !== (initial.supervisorId || null)) dirty.push("supervisor");
      const branch = dirty.includes("bu") ? resolveMovementOption(fields.bu, masterData.allBuOptions, "business unit") : undefined;
      const branchId = branch === undefined ? initial.branchId : branch?.id ?? null;
      const site = dirty.includes("site") ? resolveMovementOption(fields.site,
        masterData.dbWorkLocations.filter((location) => !branchId || location.branch_id === branchId), "site") : undefined;
      if (branch !== undefined && branchId !== initial.branchId && site === undefined && initial.workLocationId) {
        throw new Error("Select or clear the site when changing business unit.");
      }
      const aliases: Record<string, string> = { statusType: "title", effectiveDate: "effectiveDate", salaryAfterProbation: "salaryAfter", remark: "remarks" };
      const updated = await saveMovementInfo(employee, movement, {
        dirtyFields: dirty.map((field) => aliases[field] || field),
        title: fields.statusType, effectiveDate: fields.effectiveDate,
        bu: branch === undefined ? initial.bu : branch?.name || "", branchId,
        site: site === undefined ? initial.site : site?.name || "",
        workLocationId: site === undefined ? initial.workLocationId : site?.id ?? null,
        division: fields.division, department: fields.department, position: fields.position,
        employeeType: fields.employeeType, employeeLevel: fields.employeeLevel,
        supervisor: fields.supervisor, supervisorId: supervisorId.current,
        headOfDepartment: fields.headOfDepartment, headOfDepartmentId: fields.headOfDepartmentId,
        salaryType: fields.salaryType, salary: fields.salary === "" ? null : Number(fields.salary),
        contractType: fields.contractType, contractStartDate: fields.contractStartDate, contractEndDate: fields.contractEndDate,
        salaryAfter: fields.salaryAfterProbation === "" ? null : Number(fields.salaryAfterProbation),
        salaryAfterCurrency: fields.salaryAfterCurrency, salaryAfterFreq: fields.salaryAfterFreq,
        rateItems: fields.rateItems, remarks: fields.remark, file: fields.attachmentFile,
      });
      toast(appUiText("Movement Updated"), movementSaveMessage(updated), updated.application_status === "blocked" ? "error" : "success");
      onSaved(updated);
      onClose();
    } catch (err: any) {
      const message = err.message || "Failed to update movement info";
      setErrorMsg(message);
      toast(appUiText("Error"), message, "error");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  const tracked = trackMovementFields(fields, dirtyBaseline.current);
  return {
    ...tracked,
    setSupervisor: (name: string, id?: string) => {
      tracked.setSupervisor(name);
      supervisorId.current = id || null;
    },
    saving, errorMsg, supervisorOptions,
    allBuOptions: masterData.allBuOptions,
    allDivisionOptions: masterData.allDivisionOptions,
    allDepartmentOptions: masterData.allDepartmentOptions,
    allPositionOptions: masterData.allPositionOptions,
    allEmployeeLevelOptions: masterData.allEmployeeLevelOptions,
    siteOptions: masterData.siteOptions,
    contractTypes: Array.from(new Set([...masterData.contractTypes, fields.contractType].filter(Boolean))),
    rawContractTypes: masterData.rawContractTypes || [],
    reloadBranches: masterData.reloadBranches,
    reloadSites: masterData.reloadWorkLocations,
    handleSubmit,
  };
}
