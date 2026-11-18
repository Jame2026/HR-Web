import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

interface FieldRowProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

export const FieldRow: React.FC<FieldRowProps> = ({
  label,
  required,
  children,
  className = "",
}) => {
  const $ui = useAppUiText();
  return (
    <div className={`flex flex-col sm:flex-row sm:items-center gap-[6px] ${className}`}>
      <label className="sm:w-52 shrink-0 text-sm font-semibold text-slate-800 dark:text-slate-200 text-left flex items-center">
        <span>{$ui(label)}</span>
        {required && <span className="text-red-500 font-bold ml-1">*</span>}
      </label>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  );
};

