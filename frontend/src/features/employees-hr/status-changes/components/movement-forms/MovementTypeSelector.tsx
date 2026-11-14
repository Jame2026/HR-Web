import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MovementType } from "../../types";
import { MOVEMENT_TYPES } from "../../constants";

interface Props {
  selectedType: MovementType;
  onChange: (type: MovementType) => void;
}

export const MovementTypeSelector: React.FC<Props> = ({ selectedType, onChange }) => {
  const $ui = useAppUiText();
  return (
    <div>
      <label className="block text-xs font-bold uppercase tracking-wider text-foreground mb-2">{$ui("2. Movement Action Type")}<span className="text-rose-500">*</span>
      </label>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Object.entries(MOVEMENT_TYPES).map(([typeKey, cfg]) => {
          const active = selectedType === typeKey;
          return (
            <button
              key={typeKey}
              type="button"
              onClick={() => onChange(typeKey as MovementType)}
              className={`p-2.5 rounded-xl border text-left flex flex-col justify-between transition-all ${
                active
                  ? "border-primary bg-indigo-50/80 dark:bg-indigo-950/40 ring-2 ring-primary/20 shadow-xs"
                  : "border-border bg-white hover:bg-accent text-foreground"
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div
                  className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold ${
                    active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <i className={cfg.icon} />
                </div>
                {active && (
                  <i className="ri-checkbox-circle-fill text-primary dark:text-indigo-400 text-sm" />
                )}
              </div>
              <div className="font-bold text-xs text-foreground leading-tight">
                {$ui(cfg.label)}
              </div>
              <div className="text-[9px] text-muted-foreground mt-1 line-clamp-1">
                {cfg.shortLabel}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
