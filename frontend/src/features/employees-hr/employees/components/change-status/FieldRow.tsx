import { useUiText as useAppUiText } from "@/hooks/useUiText";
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
}) => { const $ui = useAppUiText(); return ((
  <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center">
    <label className="md:col-span-3 text-xs font-medium text-foreground md:text-right pr-2">
      {$ui(label)} {required && <span className="text-rose-500">*</span>}
    </label>
    <div className="md:col-span-9">{children}</div>
  </div>
)); };

