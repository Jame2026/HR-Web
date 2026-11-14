import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";

export function SmtpField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const $ui = useAppUiText();
  return (
    <div className="space-y-1.5">
      <label className="block text-xs font-semibold text-foreground">
        {$ui(label)}
      </label>
      {children}
    </div>
  );
}

export function SmtpInput({
  id,
  type = "text",
  value,
  onChange,
  placeholder,
  className = "",
}: {
  id: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const $ui = useAppUiText();
  return (
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={$ui(placeholder)}
      autoComplete="off"
      className={`w-full px-3.5 py-2.5 rounded-xl border border-border bg-white text-xs text-foreground placeholder-gray-400 dark:placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/20 dark:focus:ring-blue-500/20 focus:border-primary dark:focus:border-blue-500 transition-colors ${className}`}
    />
  );
}
