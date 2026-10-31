import React from "react";
import { CreateMissionModal } from "@/features/time-attendance/attendance/components/schedule-matrix/CreateMissionModal";

interface MissionModalProps {
  isOpen: boolean;
  onClose: () => void;
  formMode: "self" | "for_employee";
  currentEmployee?: any | null;
  onSuccess?: () => void;
}

export const MissionModal: React.FC<MissionModalProps> = ({
  isOpen,
  onClose,
  formMode,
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
    dayNumber: new Date().getDate(),
    currentCode: "",
    cellIndex: 0,
  };

  return (
    <CreateMissionModal
      target={target}
      formMode={formMode}
      onClose={onClose}
      onSaved={onSuccess}
    />
  );
};

