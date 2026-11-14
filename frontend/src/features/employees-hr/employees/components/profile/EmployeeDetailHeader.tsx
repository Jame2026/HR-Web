import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { useNavigate } from "react-router-dom";
import type { Employee } from "../../types";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

interface EmployeeDetailHeaderProps {
  employee?: Employee | null;
  onBack?: () => void;
}

export const EmployeeDetailHeader = memo(function EmployeeDetailHeader({
  employee,
  onBack,
}: EmployeeDetailHeaderProps) {
  const $ui = useAppUiText();
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/employees");
    }
  };

  return (
    <div className="flex items-center justify-between pb-4 mb-4 border-b border-border">
      <div>
        <h1 className="text-lg sm:text-xl font-normal text-foreground tracking-tight">{$ui("View Employee Detail")}</h1>
        {employee && (
          <p className="text-xs text-muted-foreground mt-0.5">
            {$ui(formatKhmerFullName(employee))}{" "}{$ui("&bull;")}{" "}{employee.employee_code || employee.id.slice(0, 8)}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-input bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 active:bg-slate-300 text-[13px] font-medium text-foreground transition-colors cursor-pointer select-none shadow-2xs"
        >
          <i className="ri-arrow-left-s-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>
    </div>
  );
});
