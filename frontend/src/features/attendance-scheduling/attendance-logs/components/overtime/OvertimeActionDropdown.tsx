import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";

export interface OvertimeActionDropdownProps {
  onCreateNew: () => void;
  onCreateRequest: () => void;
  onCreateRequestFor: () => void;
  onOpenSettings: () => void;
  canManage?: boolean;
  canManageSettings?: boolean;
}

export const OvertimeActionDropdown = memo(function OvertimeActionDropdown({
  onCreateNew,
  onCreateRequest,
  onCreateRequestFor,
  onOpenSettings,
  canManage = true,
  canManageSettings = true,
}: OvertimeActionDropdownProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (action: () => void) => {
    setIsOpen(false);
    action();
  };

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* Main Trigger Button matching user screenshot */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary hover:bg-primary text-primary-foreground text-xs sm:text-[13px] font-bold rounded-lg sm:rounded-xl shadow-xs transition-all cursor-pointer select-none"
      >
        <span>{$ui("Overtimes")}</span>
        <i className={`ri-arrow-down-s-line text-sm transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {/* Dropdown Card */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-border py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100">
          {/* Arrow Caret */}
          <div className="absolute -top-1.5 right-4 w-3 h-3 bg-white border-t border-l border-border rotate-45" />

          {/* 1. Create new overtime (Admin / Manager direct entry) */}
          {canManage && (
            <button
              type="button"
              onClick={() => handleSelect(onCreateNew)}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-xs text-left font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <i className="ri-add-circle-line text-base text-muted-foreground" />
              <span>{$ui("Create new overtime")}</span>
            </button>
          )}

          {/* 2. Create Overtime Request (For Self - Only for Manager/Admin) */}
          {canManage && (
            <button
              type="button"
              onClick={() => handleSelect(onCreateRequest)}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-xs text-left font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <i className="ri-mail-send-line text-base text-muted-foreground" />
              <span>{$ui("Create Overtime Request")}</span>
            </button>
          )}

          {/* 3. Create Overtime Request For (For Staff) */}
          {canManage && (
            <button
              type="button"
              onClick={() => handleSelect(onCreateRequestFor)}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-xs text-left font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
            >
              <i className="ri-arrow-up-down-line text-base text-muted-foreground" />
              <span>{$ui("Create Overtime Request For")}</span>
            </button>
          )}

          {/* Divider & Overtime Setting (Only for authorized managers/admins) */}
          {canManageSettings && (
            <>
              <div className="my-1 border-t border-border" />
              <button
                type="button"
                onClick={() => handleSelect(onOpenSettings)}
                className="flex items-center gap-3 w-full px-4 py-2.5 text-xs text-left font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
              >
                <i className="ri-settings-3-line text-base text-muted-foreground" />
                <span>{$ui("Overtime Setting")}</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
});
