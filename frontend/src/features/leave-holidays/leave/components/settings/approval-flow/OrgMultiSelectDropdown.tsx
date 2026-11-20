import { uiText as appUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect, useMemo } from "react";

export type DropdownOption = string | { label: string; value: string; badge?: string };

interface OrgMultiSelectDropdownProps {
  value: string[];
  options: DropdownOption[];
  onChange: (newVals: string[]) => void;
  placeholder?: string;
  className?: string;
}

export const OrgMultiSelectDropdown: React.FC<OrgMultiSelectDropdownProps> = ({
  value,
  options,
  onChange,
  placeholder = "Select",
  className = "",
}) => {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
      return () => document.removeEventListener("mousedown", handleOutsideClick);
    }
  }, [isOpen]);

  const normalizedOptions = useMemo(() => {
    return options.map((opt) => {
      if (typeof opt === "string") {
        return { label: opt, value: opt };
      }
      return opt;
    });
  }, [options]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) => (opt.label.toLowerCase().includes(q) || appUiText(opt.label).toLowerCase().includes(q)) || (opt.badge && opt.badge.toLowerCase().includes(q))
    );
  }, [normalizedOptions, search]);

  const handleToggle = (val: string) => {
    if (val === "All") {
      onChange(["All"]);
      return;
    }
    const cleanList = value.filter((x) => x !== "All");
    if (cleanList.includes(val)) {
      const next = cleanList.filter((x) => x !== val);
      onChange(next);
    } else {
      onChange([...cleanList, val]);
    }
  };

  const handleRemove = (val: string) => {
    const next = value.filter((x) => x !== val);
    onChange(next);
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {/* Trigger Box matching Screenshot 2 */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          }
        }}
        className={`w-full min-h-[36px] px-3.5 py-1 border rounded-[6px] bg-white dark:bg-background flex items-center justify-between cursor-pointer transition-colors text-sm select-none ${
          isOpen
            ? "border-[#0284c7] ring-1 ring-[#0284c7]"
            : "border-slate-200 hover:border-slate-300 dark:border-border"
        }`}
      >
        {value.length === 0 ? (
          <span className="text-muted-foreground font-normal">
            {$ui(placeholder)}
          </span>
        ) : (
          <div className="flex items-center flex-wrap gap-1 flex-1 py-0.5 pr-2">
            {value.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-muted text-foreground text-xs font-normal border border-border"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(item);
                  }}
                  className="text-muted-foreground hover:text-rose-500 cursor-pointer text-xs leading-none"
                  title={$ui("Remove {{value0}}", { value0: (item) })}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        <i
          className={`ri-arrow-down-s-line text-muted-foreground text-sm shrink-0 transition-transform duration-200 ${
            isOpen ? "rotate-180 text-primary" : ""
          }`}
        />
      </div>

      {/* Floating Dropdown Menu */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 z-50 bg-white border border-border rounded-md shadow-xl text-xs overflow-hidden animate-in fade-in-50">
          {normalizedOptions.length > 5 && (
            <div className="p-2 border-b border-border sticky top-0 bg-white z-10">
              <div className="relative">
                <i className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs" />
                <input
                  type="text"
                  placeholder={$ui("Search...")}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full pl-7 pr-2.5 py-1 text-xs border border-border rounded bg-muted text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          )}

          <div className="max-h-56 overflow-y-auto divide-y divide-slate-50 dark:divide-slate-800/40">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-3 text-center text-muted-foreground text-xs">{$ui("No options found")}</div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = value.includes(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => handleToggle(opt.value)}
                    className={`px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-sky-50 dark:bg-sky-950/40 text-primary font-semibold"
                        : "text-foreground hover:bg-accent"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span>{$ui(opt.label)}</span>
                      {opt.badge && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] bg-muted text-muted-foreground border border-border font-normal">
                          {opt.badge}
                        </span>
                      )}
                    </div>
                    {isSelected && (
                      <i className="ri-check-line text-primary font-bold text-sm" />
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
