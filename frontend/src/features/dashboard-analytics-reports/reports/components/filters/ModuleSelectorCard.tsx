import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { MODULES } from "../../constants";
import { usePermissions } from "@/features/auth";
import { openableReport } from "../../reportCatalog";

interface ModuleSelectorCardProps {
  activeModule: string;
  onSelectModule: (modId: string) => void;
}

export const ModuleSelectorCard = memo(function ModuleSelectorCard({
  activeModule,
  onSelectModule,
}: ModuleSelectorCardProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const { can } = usePermissions();
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selected = MODULES.find((m) => m.id === activeModule) || MODULES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  return (
    <div className="p-4 relative" ref={dropdownRef}>
      <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">{$ui("Report Module")}</label>

      {/* Dropdown Toggle Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-3 p-2.5 bg-muted hover:bg-accent border border-border rounded-xl transition-all text-left cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <i className={`${selected.icon} text-base`} />
          </div>
          <div className="min-w-0">
            <p className="text-xs sm:text-[13px] font-bold text-foreground truncate leading-tight">
              {$ui(selected.label)}
            </p>
            <p className="text-[10px] text-muted-foreground truncate mt-0.5">
              {selected.desc}
            </p>
          </div>
        </div>
        <div className="w-6 h-6 rounded-lg bg-white border border-border flex items-center justify-center text-muted-foreground shrink-0 shadow-2xs">
          <i className={`ri-arrow-down-s-line text-sm transition-transform duration-200 ${isOpen ? "rotate-180 text-primary" : ""}`} />
        </div>
      </button>

      {/* Dropdown Popover Menu */}
      {isOpen && (
        <div className="absolute left-4 right-4 top-full mt-1.5 z-50 bg-white border border-border rounded-xl shadow-xl p-1.5 max-h-80 overflow-y-auto space-y-1 animate-in fade-in zoom-in-95 duration-150">
          {MODULES.filter((m) => openableReport(m.id, can)).map((m) => {
            const isSelected = activeModule === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onSelectModule(m.id);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 p-2 rounded-lg text-left transition-all cursor-pointer ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "hover:bg-accent text-foreground"
                }`}
              >
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
                    isSelected ? "bg-white/20 text-white" : "bg-muted text-foreground"
                  }`}
                >
                  <i className={`${m.icon} text-sm`} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-bold truncate leading-tight ${isSelected ? "text-white" : "text-foreground"}`}>
                    {$ui(m.label)}
                  </p>
                  <p className={`text-[10px] truncate mt-0.5 ${isSelected ? "text-white/80" : "text-muted-foreground"}`}>
                    {m.desc}
                  </p>
                </div>
                {isSelected && (
                  <i className="ri-check-line text-sm font-bold text-white shrink-0 pr-1" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
});
