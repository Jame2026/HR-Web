import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";

interface ComplaintHeaderProps {
  onNew: () => void;
  canManage?: boolean;
}

export const ComplaintHeader = memo(function ComplaintHeader({
  onNew,
  canManage = true,
}: ComplaintHeaderProps) {
  const $ui = useAppUiText();
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    if (showDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showDropdown]);

  return (
    <div className="flex items-center justify-between pt-1 pb-3">
      {/* Title */}
      <h1 className="text-xl font-normal text-foreground tracking-tight">
        {$ui("Complaints/Suggestions")}
      </h1>

      {/* Top Right Header Dropdown with Primary Logo Color #253C7D */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setShowDropdown(!showDropdown)}
            className="px-4 py-1.5 rounded-sm bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-medium flex items-center gap-2 transition-all cursor-pointer shadow-2xs"
          >
            <span>{$ui("Complaints/Suggestions")}</span>
            <i
              className={`ri-arrow-down-s-line text-xs transition-transform duration-150 ${
                showDropdown ? "rotate-180" : ""
              }`}
            />
          </button>

          {showDropdown && canManage && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-8 w-56 rounded-md bg-white border border-border shadow-xl py-1.5 z-50 text-xs animate-in fade-in zoom-in-95 duration-100"
            >
              <button
                type="button"
                onClick={() => {
                  setShowDropdown(false);
                  onNew();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-add-circle-line text-sm text-primary shrink-0 w-5 text-center" />
                <span>{$ui("Create New Complaint/Suggestion")}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
