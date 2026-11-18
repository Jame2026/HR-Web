import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/shared/components/ui/button";
import type { EmployeeMovement } from "../types";

interface MovementsHeaderProps {
  movements: EmployeeMovement[];
  onOpenRecordModal: () => void;
  onOpenSettings?: () => void;
  canManageSettings?: boolean;
}

export const MovementsHeader: React.FC<MovementsHeaderProps> = ({
  onOpenRecordModal,
  onOpenSettings,
  canManageSettings = true,
}) => {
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
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{$ui("Change Status")}</h1>
      </div>

      {/* Top Right Actions */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={dropdownRef}>
          <Button
            type="button"
            size="lg"
            aria-label={$ui("Change Status")}
            aria-expanded={showDropdown}
            aria-haspopup="menu"
            onClick={() => setShowDropdown(!showDropdown)}
            className="min-w-[12.5rem] justify-between px-6 text-sm font-semibold shadow-sm"
          >
            <span>{$ui("Change Status")}</span>
            <i className={`ri-arrow-down-s-line text-sm transition-transform duration-150 ${showDropdown ? "rotate-180" : ""}`} />
          </Button>

          {showDropdown && (
            <div
              role="menu"
              onClick={(e) => e.stopPropagation()}
              className="absolute right-0 top-full mt-2 w-56 rounded-md bg-white border border-border shadow-xl py-1 z-50 text-xs animate-in fade-in zoom-in-95 duration-100 font-sans"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setShowDropdown(false);
                  onOpenRecordModal();
                }}
                className="w-full text-left px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2.5 cursor-pointer"
              >
                <i className="ri-add-circle-line text-sm text-primary shrink-0 w-5 text-center" />
                <span>{$ui("Create New Change Status")}</span>
              </button>
              {canManageSettings && (
                <Link
                  to="/change-statuses/settings"
                  role="menuitem"
                  onClick={() => {
                    setShowDropdown(false);
                    if (onOpenSettings) onOpenSettings();
                  }}
                  className="w-full text-left px-3.5 py-2 text-xs font-medium text-foreground hover:bg-accent flex items-center gap-2.5 cursor-pointer border-t border-border"
                >
                  <i className="ri-settings-3-line text-sm text-muted-foreground shrink-0 w-5 text-center" />
                  <span>{$ui("Change Status Setting")}</span>
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
