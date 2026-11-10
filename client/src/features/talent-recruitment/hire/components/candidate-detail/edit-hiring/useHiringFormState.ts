import { useState, useEffect, useRef, useCallback } from "react";
import type { Candidate } from "../../../types";
import type { EditHiringFormData } from "./types";
import { deriveBuHandle } from "@/features/employees-hr/employees/constants";
import { getInitialHiringFormData } from "./hiringFormDefaults";
import { useHiringModalData } from "./useHiringModalData";

export function useHiringFormState(isOpen: boolean, candidate: Candidate) {
  const [formData, setFormData] = useState<EditHiringFormData>(() => getInitialHiringFormData(candidate));
  const isDirtyRef = useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setFormData(getInitialHiringFormData(candidate));
      isDirtyRef.current = false;
    }
  }, [isOpen, candidate]);

  const modalData = useHiringModalData(isOpen, formData);

  const handleChange = useCallback((field: keyof EditHiringFormData, value: string) => {
    isDirtyRef.current = true;
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  const handleSelectBranch = useCallback((branchId: string) => {
    isDirtyRef.current = true;
    if (!branchId) {
      setFormData((prev) => ({
        ...prev,
        code_bu: "",
        bu_full_name: "",
        handle_bu: "",
        site: "",
      }));
      return;
    }
    const branch = modalData.cleanBranches.find((b) => b.id === branchId);
    if (branch) {
      const code = modalData.getBranchCode(branch.name);
      const branchWorkSites = modalData.workSites.filter((wl) => wl.branch_id === branch.id);
      const matchingSub = branchWorkSites.find(
        (s) => formData.site && s.name.toLowerCase() === formData.site.toLowerCase()
      );

      const newSite = matchingSub ? matchingSub.name : `Main Office (${branch.name})`;
      const newLocation = matchingSub ? (matchingSub.description || matchingSub.name) : (branch.location || "Phnom Penh, Cambodia");

      setFormData((prev) => ({
        ...prev,
        code_bu: code,
        bu_full_name: branch.name,
        handle_bu: deriveBuHandle(branch.name, code),
        site: newSite,
        working_location: newLocation,
      }));
    }
  }, [modalData, formData.site]);

  const handleSelectSite = useCallback((siteIdOrVal: string) => {
    isDirtyRef.current = true;
    if (!siteIdOrVal) {
      const mainOfficeLabel = modalData.currentBranch ? `Main Office (${modalData.currentBranch.name})` : "Main Office";
      const loc = modalData.currentBranch?.location || "Phnom Penh, Cambodia";
      setFormData((prev) => ({
        ...prev,
        site: mainOfficeLabel,
        working_location: loc,
      }));
      return;
    }

    const targetSite = modalData.workSites.find((s) => s.id === siteIdOrVal || s.name === siteIdOrVal);
    if (targetSite) {
      let loc = targetSite.description || targetSite.name;
      const lower = targetSite.name.toLowerCase();
      if (lower.includes("kampong thom") || lower.includes("kampongthom")) loc = "Kampong Thom";
      else if (lower.includes("battambang") || lower.includes("btb")) loc = "Battambang";
      else if (lower.includes("siem reap")) loc = "Siem Reap";
      else if (lower.includes("poipet")) loc = "Poipet";

      setFormData((prev) => ({
        ...prev,
        site: targetSite.name,
        working_location: loc,
      }));
    }
  }, [modalData.currentBranch, modalData.workSites]);

  return {
    formData,
    setFormData,
    isDirtyRef,
    handleChange,
    handleSelectBranch,
    handleSelectSite,
    ...modalData,
  };
}
