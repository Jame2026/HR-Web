import React from "react";
import { CreateMissionModal } from "@/features/time-attendance/attendance/components/schedule-matrix/CreateMissionModal";

interface MissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  formMode: "self" | "for_employee";
  mode?: "self" | "for_employee";
  currentEmployee?: any | null;
  onSuccess?: () => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  isOpen,
  onClose,
  formMode,
  mode,
  currentEmployee,
  onSuccess,
}) => {
  if (!isOpen) return null;

  const today = new Date().toISOString().split("T")[0];
  const target = {
    empId: currentEmployee?.id || "",
    empName: currentEmployee?.display_name || currentEmployee?.full_name || "Employee",
    employeeCode: currentEmployee?.employee_code || currentEmployee?.biometric_user_id || "",
    dateString: today,
    cellIndex: 0,
    dayNumber: new Date().getDate(),
    currentCode: "",
  };

  return (
    <CreateMissionModal
      target={target}
      formMode={mode ?? formMode}
      onClose={onClose}
      onSaved={onSuccess}
    />
  );
};

