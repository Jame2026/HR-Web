import React from "react";

interface FieldRowProps {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}

export const FieldRow: React.FC<FieldRowProps> = ({
  label,
  required,
  children,
}) => (
  <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
    <label className="md:col-span-3 text-xs font-medium text-slate-600 dark:text-slate-300 md:text-right pr-2">
      {label} {required && <span className="text-rose-500">*</span>}
    </label>
    <div className="md:col-span-9">{children}</div>
  </div>
);

