import type { ReactNode } from "react";
import { useUiText } from "@/hooks/useUiText";

interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function Field({ id, label, required, error, hint, children }: FieldProps) {
  const $ui = useUiText();
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-semibold text-foreground">
        {$ui(label)}{required && <span aria-hidden="true" className="text-[#B3204F]"> *</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{$ui(hint)}</p>}
      {error && <p id={`${id}-error`} role="alert" className="text-xs font-semibold text-[#B3204F]">{$ui(error)}</p>}
    </div>
  );
}
