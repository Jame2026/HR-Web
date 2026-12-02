import { useId } from "react";
import { useUiText } from "@/hooks/useUiText";
import type { AlertDistanceInput } from "../autoCheckoutDistances";

export function AutoCheckoutDistanceFields({ value, onChange, defaults, label, disabled = false }: {
  value: AlertDistanceInput;
  onChange: (value: AlertDistanceInput) => void;
  defaults: AlertDistanceInput;
  label: string;
  disabled?: boolean;
}) {
  const $ui = useUiText();
  const id = useId();
  return (
    <div className="grid min-w-[210px] grid-cols-2 gap-3">
      {(["first", "second"] as const).map((field) => (
        <label key={field} htmlFor={`${id}-${field}`} className="space-y-1 text-[11px] font-medium text-muted-foreground">
          <span>{$ui(field === "first" ? "First alert" : "Second alert")}</span>
          <span className="relative block">
            <input id={`${id}-${field}`} type="number" min="0.001" max="100000" step="any" inputMode="decimal"
              aria-label={`${label}: ${$ui(field === "first" ? "First alert" : "Second alert")}`}
              value={value[field]} placeholder={defaults[field]} disabled={disabled}
              onChange={(event) => onChange({ ...value, [field]: event.target.value })}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-3 pr-7 font-mono text-xs font-semibold text-foreground outline-hidden placeholder:font-normal placeholder:text-muted-foreground focus:ring-1 focus:ring-primary disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800" />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-muted-foreground">{$ui("m")}</span>
          </span>
        </label>
      ))}
    </div>
  );
}
