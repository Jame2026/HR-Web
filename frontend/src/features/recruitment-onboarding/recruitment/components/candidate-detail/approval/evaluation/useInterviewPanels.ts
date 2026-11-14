import { getUiLocale } from "@/i18n/locale";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect, useCallback, useMemo } from "react";
import type { Interview, CandidateApproval } from "../../../../types";
import {
  fetchBuEmployeesForCandidate,
  type BuEmployeeOption,
} from "../../../../services/candidateApprovalService";
import { toast } from "@/components/Toast";
import {
  isMockName,
  buildInvitedPanelMember,
  buildImportedInterviewPanels,
} from "./interviewImportHelper";

export { isMockName };

interface UseInterviewPanelsProps {
  data: CandidateApproval;
  onChange: (updated: CandidateApproval) => void;
  interviews?: Interview[];
}

export function useInterviewPanels({
  data,
  onChange,
  interviews = [],
}: UseInterviewPanelsProps) {
  const panels = useMemo(() => data.interview_panels || [], [data.interview_panels]);
  const [buEmployees, setBuEmployees] = useState<BuEmployeeOption[]>([]);
  const [loadingEmployees, setLoadingEmployees] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingEmployees(true);
    fetchBuEmployeesForCandidate(data.branch_id, data.business_unit)
      .then((list) => {
        if (active) {
          setBuEmployees(list);
          setLoadingEmployees(false);
        }
      })
      .catch(() => {
        if (active) setLoadingEmployees(false);
      });

    return () => {
      active = false;
    };
  }, [data.branch_id, data.business_unit]);

  const handleInviteEmployee = useCallback(
    (empId: string) => {
      if (!empId) return;
      const emp = buEmployees.find((e) => e.id === empId);
      if (!emp) return;

      const updated = buildInvitedPanelMember(emp, interviews, panels);
      onChange({ ...data, interview_panels: updated });
    },
    [buEmployees, panels, interviews, data, onChange]
  );

  const handleAddCustomPanel = useCallback(() => {
    const nowFormatted =
      new Date().toLocaleDateString(getUiLocale("en-US"), {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }) + " 3:00PM";

    onChange({
      ...data,
      interview_panels: [
        ...panels,
        {
          name: "",
          date_time: nowFormatted,
          position: "Panel Member",
          signature: "Verified",
        },
      ],
    });
  }, [panels, data, onChange]);

  const handleImportInterviews = useCallback(() => {
    if (!interviews || interviews.length === 0) return;

    const updated = buildImportedInterviewPanels(interviews, panels, data);
    onChange(updated);
    toast(
      appUiText("Evaluations & Panels Synced"),
      appUiText("Interview panels updated to Signed with interview end time, and evaluator remarks fetched."),
      "success"
    );
  }, [interviews, panels, data, onChange]);

  const handleRemovePanel = useCallback(
    (index: number) => {
      const next = panels.filter((_, i) => i !== index);
      onChange({ ...data, interview_panels: next });
    },
    [panels, data, onChange]
  );

  const handleNameChange = useCallback(
    (idx: number, val: string) => {
      const next = [...panels];
      next[idx].name = val;

      const matched = buEmployees.find(
        (e) => e.name.toLowerCase() === val.trim().toLowerCase()
      );
      if (matched && matched.role) {
        next[idx].position = matched.role;
      }

      onChange({ ...data, interview_panels: next });
    },
    [panels, buEmployees, data, onChange]
  );

  const handleFieldChange = useCallback(
    (idx: number, field: "date_time" | "position" | "signature", val: string) => {
      const next = [...panels];
      next[idx][field] = val;
      onChange({ ...data, interview_panels: next });
    },
    [panels, data, onChange]
  );

  const hasLegacyMockPanels = panels.some((p) => isMockName(p.name));

  const handleClearLegacyMocks = useCallback(() => {
    const cleaned = panels.filter((p) => !isMockName(p.name));
    onChange({ ...data, interview_panels: cleaned });
  }, [panels, data, onChange]);

  return {
    panels,
    buEmployees,
    loadingEmployees,
    hasLegacyMockPanels,
    handleInviteEmployee,
    handleAddCustomPanel,
    handleImportInterviews,
    handleRemovePanel,
    handleNameChange,
    handleFieldChange,
    handleClearLegacyMocks,
  };
}
