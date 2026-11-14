import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { SPECIAL_REQUIREMENTS_OPTIONS } from "../../constants";

interface RequirementsSelectDropdownProps {
  selectedRequirements?: string[];
  selectedReqs?: string[];
  onToggleRequirement?: (label: string) => void;
  onToggleReq?: (label: string) => void;
  onSetRequirements?: (reqs: string[]) => void;
  onSetReqs?: (reqs: string[]) => void;
  customReq?: string;
  setCustomReq?: (val: string) => void;
}

export const RequirementsSelectDropdown = memo(function RequirementsSelectDropdown({
  selectedRequirements,
  selectedReqs,
  onToggleRequirement,
  onToggleReq,
  onSetRequirements,
  onSetReqs,
  customReq = "",
  setCustomReq,
}: RequirementsSelectDropdownProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const currentReqs = selectedRequirements ?? selectedReqs ?? [];

  const handleToggle = (label: string) => {
    if (onToggleRequirement) onToggleRequirement(label);
    if (onToggleReq) onToggleReq(label);
  };

  const handleSet = (reqs: string[]) => {
    if (onSetRequirements) onSetRequirements(reqs);
    if (onSetReqs) onSetReqs(reqs);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const selectAll = () => {
    handleSet(SPECIAL_REQUIREMENTS_OPTIONS.map((o) => o.label));
  };

  const clearAll = () => {
    handleSet([]);
  };

  return (
    <div className="relative space-y-2" ref={dropdownRef}>
      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block">{$ui("Required Equipment & Support")}</label>

      {/* Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`w-full px-3.5 py-2.5 bg-muted hover:bg-white border rounded-2xl text-xs text-left font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer shadow-2xs ${
          isOpen
            ? "border-primary ring-2 ring-primary/10 bg-white"
            : "border-border hover:border-input"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-sm shrink-0">
            <i className="ri-tools-line" />
          </div>
          <span className="truncate text-foreground">
            {currentReqs.length === 0
              ? $ui("Select required equipment & support...")
              : $ui("{{value0}} item{{value1}} selected ({{value2}})", { value0: (currentReqs.length), value1: (currentReqs.length > 1 ? "s" : ""), value2: (currentReqs.join(", ")) })}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {currentReqs.length > 0 && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground">
              {currentReqs.length}
            </span>
          )}
          <i
            className={`ri-arrow-down-s-line text-muted-foreground text-base transition-transform duration-200 ${
              isOpen ? "rotate-180 text-primary" : ""
            }`}
          />
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white border border-border rounded-2xl shadow-xl z-50 p-2 space-y-1.5 animate-in fade-in zoom-in-95 duration-100 max-h-60 overflow-y-auto">
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-muted-foreground border-b border-border">
            <span>{$ui("Choose equipment needed:")}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="text-primary font-bold hover:underline cursor-pointer"
              >{$ui("Select All")}</button>
              <span>{$ui("&middot;")}</span>
              <button
                type="button"
                onClick={clearAll}
                className="text-muted-foreground hover:text-foreground font-medium cursor-pointer"
              >{$ui("Clear")}</button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 pt-1">
            {SPECIAL_REQUIREMENTS_OPTIONS.map((req) => {
              const isSelected = currentReqs.includes(req.label);
              return (
                <div
                  key={req.label}
                  onClick={() => handleToggle(req.label)}
                  className={`p-2 rounded-xl flex items-center justify-between gap-2 cursor-pointer transition-colors text-xs font-semibold ${
                    isSelected
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-accent text-foreground"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <i className={`${req.icon} text-sm shrink-0`} />
                    <span className="truncate">{$ui(req.label)}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => {}}
                    className="w-4 h-4 rounded text-primary focus:ring-primary pointer-events-none"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {setCustomReq && (
        <input
          type="text"
          value={customReq}
          onChange={(e) => setCustomReq(e.target.value)}
          placeholder={$ui("Other custom equipment or requirements (optional)...")}
          className="w-full px-3.5 py-2 bg-muted border border-border rounded-2xl text-xs font-semibold focus:bg-white focus:outline-none focus:border-primary"
        />
      )}
    </div>
  );
});
