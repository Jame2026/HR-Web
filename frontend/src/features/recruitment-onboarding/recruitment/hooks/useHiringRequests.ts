import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { HiringRequest, NewHiringRequestFormState, Branch } from "../types";
import { INITIAL_HIRING_REQUEST_FORM } from "../constants";
import { useHiringRequestDecision } from "./useHiringRequestDecision";
import { submitHiringRequest } from "./hiringRequestCreation";

interface UseHiringRequestsProps {
  actorName: string;
  actorRole: string;
  actorEmail?: string;
  myEmployeeId?: string;
  userBranchId?: string | null;
  userBranchName?: string | null;
  targetBranch?: string | null;
  isAdmin?: boolean;
  isSuperAdmin?: boolean;
  canChairmanApprove?: boolean;
  canRequest?: boolean;
  loadData: () => Promise<void>;
  branches?: Branch[];
}

export function useHiringRequests({
  actorName,
  actorRole,
  actorEmail,
  myEmployeeId,
  userBranchId,
  userBranchName,
  targetBranch,
  isAdmin = false,
  isSuperAdmin = false,
  canChairmanApprove = false,
  canRequest = true,
  loadData,
  branches = [],
}: UseHiringRequestsProps) {
  const [showRequestModal, setShowRequestModal] = useState(false);
  const [requestForm, setRequestForm] = useState<NewHiringRequestFormState>(INITIAL_HIRING_REQUEST_FORM);
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [hiringRequests, setHiringRequests] = useState<HiringRequest[]>([]);

  const decision = useHiringRequestDecision({
    actorName,
    actorRole,
    userBranchName: userBranchName || undefined,
    loadData,
    canChairmanApprove,
    isSuperAdmin,
  });

  const [editingRequest, setEditingRequest] = useState<HiringRequest | null>(null);

  const openCreateRequest = useCallback((defaultBranchId?: string) => {
    if (!canRequest) {
      toast(appUiText("Access Restricted"), appUiText("Only Business Unit Managers and Authorized Leadership can submit hiring requisitions."), "warning");
      return;
    }

    setEditingRequest(null);
    const activeBranchId = defaultBranchId || targetBranch || userBranchId || "";
    const matchedBranch = branches.find((b) => b.id === activeBranchId);
    const resolvedBuName = matchedBranch?.name || userBranchName || "";

    setRequestForm({
      ...INITIAL_HIRING_REQUEST_FORM,
      company: "UNI",
      business_unit: resolvedBuName,
      branch_id: activeBranchId,
    });
    setShowRequestModal(true);
  }, [canRequest, branches, targetBranch, userBranchId, userBranchName]);

  const openEditRequest = useCallback((req: HiringRequest) => {
    setEditingRequest(req);
    setRequestForm({
      title: req.title || "",
      position: req.position || req.title || "",
      department: req.department || "",
      division: req.division || "",
      company: req.company || "UNI",
      business_unit: req.business_unit || req.branches?.name || "",
      site: req.site || "",
      branch_id: req.branch_id || "",
      position_type: req.position_type || "new",
      replacement_for_id: req.replacement_for_id || "",
      replacement_for_name: req.replacement_for_name || "",
      location: req.location || "",
      employee_type: req.employee_type || req.employment_type || "FULL-TIME",
      employment_type: req.employment_type || req.employee_type || "FULL-TIME",
      employee_level: req.employee_level || "Senior",
      contract_type: req.contract_type || "1-YEAR FDC",
      target_joining_date: req.target_joining_date || "",
      job_description: req.job_description || "",
      jd_summary: req.jd_summary || "",
      jd_responsibilities: req.jd_responsibilities || "",
      jd_requirements: req.jd_requirements || "",
      jd_qualifications: req.jd_qualifications || "",
      jd_reporting_line: req.jd_reporting_line || "",
      hiring_manager_id: req.hiring_manager_id || "",
      hiring_manager_name: req.hiring_manager_name || "",
      headcount: req.headcount || 1,
      salary_min: req.salary_min != null ? String(req.salary_min) : "",
      salary_max: req.salary_max != null ? String(req.salary_max) : "",
      justification: req.justification || "",
      urgency: req.urgency || "medium",
      assigned_recruiter_id: req.assigned_recruiter_id || req.hr_assigned_to_id || "",
      assigned_recruiter_name: req.assigned_recruiter_name || req.hr_assigned_to_name || "",
    });
    setShowRequestModal(true);
  }, []);

  const handleCreateRequest = useCallback(
    async (e: React.SubmitEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!canRequest && !editingRequest) {
        toast(appUiText("Access Restricted"), appUiText("Only Business Unit Managers and Authorized Leadership can submit hiring requisitions."), "warning");
        return;
      }
      if (!requestForm.title.trim() || !requestForm.department.trim()) {
        toast(appUiText("Validation"), appUiText("Please provide a job title and department."), "error");
        return;
      }

      // Handle Edit Mode Update
      if (editingRequest) {
        setSubmittingRequest(true);
        try {
          await api.put(`/recruitment/hiring-requests/${encodeURIComponent(editingRequest.id)}`, {
              title: requestForm.title.trim(),
              department: requestForm.department.trim(),
              division: requestForm.division || null,
              company: requestForm.company || "UNI",
              business_unit: requestForm.business_unit || null,
              site: requestForm.site || null,
              branch_id: requestForm.branch_id || null,
              position_type: requestForm.position_type || "new",
              replacement_for_id: requestForm.replacement_for_id || null,
              replacement_for_name: requestForm.replacement_for_name || null,
              location: requestForm.location || null,
              employee_type: requestForm.employee_type || requestForm.employment_type || "FULL-TIME",
              employment_type: requestForm.employment_type || requestForm.employee_type || "FULL-TIME",
              employee_level: requestForm.employee_level || "Senior",
              contract_type: requestForm.contract_type || "1-YEAR FDC",
              target_joining_date: requestForm.target_joining_date || null,
              job_description: requestForm.job_description || null,
              jd_summary: requestForm.jd_summary || null,
              jd_responsibilities: requestForm.jd_responsibilities || null,
              jd_requirements: requestForm.jd_requirements || null,
              jd_qualifications: requestForm.jd_qualifications || null,
              jd_reporting_line: requestForm.jd_reporting_line || null,
              hiring_manager_id: requestForm.hiring_manager_id || null,
              hiring_manager_name: requestForm.hiring_manager_name || null,
              headcount: Number(requestForm.headcount) || 1,
              salary_min: requestForm.salary_min ? Number(requestForm.salary_min) : null,
              salary_max: requestForm.salary_max ? Number(requestForm.salary_max) : null,
              justification: requestForm.justification || null,
              urgency: requestForm.urgency || "medium",
              assigned_recruiter_id: requestForm.assigned_recruiter_id || null,
          });

          toast(appUiText("Requisition Updated"), appUiText("Hiring requisition {{value0}} updated successfully.", { value0: (editingRequest.requisition_id || "") }), "success");
          setShowRequestModal(false);
          setEditingRequest(null);
          await loadData();
        } catch (err: any) {
          toast(appUiText("Error"), err.message || appUiText("Failed to update hiring request"), "error");
        } finally {
          setSubmittingRequest(false);
        }
        return;
      }

      setSubmittingRequest(true);
      try {
        const { reqCode, branchName, isBuCeoAdmin } = await submitHiringRequest({
          requestForm,
          actorName,
          actorRole,
          userBranchId,
          userBranchName,
          branches,
        });

        const msg = isBuCeoAdmin
          ? `Requisition ${reqCode} endorsed by BU CEO and forwarded to HR Division.`
          : `Requisition ${reqCode} submitted for ${branchName} leadership review.`;
        toast(appUiText("Request Submitted"), msg, "success");
        setShowRequestModal(false);
        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to submit hiring request"), "error");
      } finally {
        setSubmittingRequest(false);
      }
    },
    [canRequest, editingRequest, requestForm, actorName, actorRole, loadData, branches, userBranchId, userBranchName]
  );

  const handleDeleteRequest = useCallback(
    async (id: string) => {
      const target = hiringRequests.find((r) => r.id === id);
      const isOwner = Boolean(
        (myEmployeeId && target?.requested_by_id === myEmployeeId) ||
        (actorEmail && target?.requested_by_email?.toLowerCase() === actorEmail.toLowerCase()) ||
        (actorName && target?.requested_by_name?.toLowerCase() === actorName.toLowerCase())
      );

      const canDelete = isOwner || isSuperAdmin;

      if (!canDelete) {
        toast(appUiText("Permission Denied"), appUiText("Only the requester (or Super Admin) can delete this hiring requisition. Other reviewers can only reject it."), "error");
        return;
      }

      const reqTitle = target?.requisition_id ? `${target.requisition_id} (${target.title || "Requisition"})` : target?.title || "this hiring requisition";
      if (!await confirmAction(appUiText("Are you sure you want to move {{value0}} to the recycle bin?", { value0: (reqTitle) }))) return;

      try {
        await api.delete(`/recruitment/hiring-requests/${encodeURIComponent(id)}`);

        setHiringRequests((prev) => prev.filter((r) => r.id !== id));
        toast(appUiText("Moved to Recycle Bin"), appUiText("Hiring requisition moved to the recycle bin."), "info");

        logActivity({
          module: "hire",
          action: "deleted",
          entityType: "hiring_request",
          entityId: id,
          actorName: actorName || "User",
          actorRole: actorRole || "Unknown",
          description: `Moved hiring requisition ${target?.requisition_id || id} (${target?.title || "Role"}) to the recycle bin`,
        });

        await loadData();
      } catch (err: any) {
        toast(appUiText("Error"), err.message || appUiText("Failed to delete request"), "error");
      }
    },
    [hiringRequests, myEmployeeId, actorEmail, actorName, actorRole, isSuperAdmin, loadData, setHiringRequests]
  );

  return {
    showRequestModal,
    setShowRequestModal,
    editingRequest,
    setEditingRequest,
    openEditRequest,
    requestForm,
    setRequestForm,
    submittingRequest,
    hiringRequests,
    setHiringRequests,
    openCreateRequest,
    handleCreateRequest,
    handleDeleteRequest,
    ...decision,
  };
}

