import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect } from "react";
import type { ITTabType } from "../../types";

interface AssetNavDropdownProps {
  currentTab: ITTabType;
  onSelectTab: (tab: ITTabType) => void;
  className?: string;
}

interface NavItem {
  key: ITTabType;
  label: string;
  icon: string;
}

const NAV_ITEMS: NavItem[] = [
  { key: "categories", label: "Category", icon: "ri-settings-4-line" },
  { key: "assets", label: "Asset Inventory", icon: "ri-box-3-line" },
  { key: "assignments", label: "Assignment and Return", icon: "ri-loop-left-line" },
  { key: "history", label: "History", icon: "ri-calendar-line" },
];

export const AssetNavDropdown: React.FC<AssetNavDropdownProps> = ({
  currentTab,
  onSelectTab,
  className = "",
}) => {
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

  return (
    <div className={`relative inline-block text-left select-none ${className}`} ref={containerRef}>
      {/* Trigger matching screenshot style */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground hover:text-primary transition-colors py-1 cursor-pointer group focus:outline-none focus-visible:outline-none"
      >
        <span>{$ui("Asset")}</span>
        <i
          className={`ri-arrow-down-s-line text-xs text-muted-foreground group-hover:text-primary transition-transform duration-150 ${
            isOpen ? "rotate-180 text-primary" : ""
          }`}
        />
      </button>

      {/* Popover Dropdown matching Screenshot */}
      {isOpen && (
        <div className="absolute left-0 mt-1.5 w-56 bg-white rounded-md shadow-xl border border-border py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs">
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentTab === item.key ||
              (item.key === "assets" && currentTab === "settings");

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  onSelectTab(item.key);
                  setIsOpen(false);
                }}
                className={`w-full px-3.5 py-2 text-left flex items-center gap-2.5 transition-colors cursor-pointer ${
                  isActive
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-accent hover:text-foreground"
                }`}
              >
                <i className={`${item.icon} text-sm ${isActive ? "text-primary" : "text-muted-foreground"}`} />
                <span className="truncate">{$ui(item.label)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
