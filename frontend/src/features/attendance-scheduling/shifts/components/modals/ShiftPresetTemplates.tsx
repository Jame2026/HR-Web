import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { SHIFT_TEMPLATES } from "../../constants";
import type { ShiftForm, ShiftTemplate } from "../../types";

interface ShiftPresetTemplatesProps {
  shiftForm: ShiftForm;
  onApplyTemplate: (tpl: ShiftTemplate) => void;
}

export const ShiftPresetTemplates = memo(function ShiftPresetTemplates({
  shiftForm,
  onApplyTemplate,
}: ShiftPresetTemplatesProps) {
  const $ui = useAppUiText();
  return (
    <div>
      <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">{$ui("Quick Shift Presets")}</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {SHIFT_TEMPLATES.map((tpl) => {
          const isActive = shiftForm.start_time === tpl.start && shiftForm.end_time === tpl.end;
          return (
            <button
              key={tpl.name}
              type="button"
              onClick={() => onApplyTemplate(tpl)}
              className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                isActive
                  ? "bg-blue-50 border-primary ring-1 ring-primary shadow-2xs"
                  : "bg-muted border-border hover:bg-accent hover:border-input"
              }`}
            >
              <p className="text-xs font-bold text-foreground truncate flex items-center justify-between">
                <span>{$ui(tpl.label)}</span>
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tpl.color }} />
              </p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {tpl.start} – {tpl.end}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
});
