import React, { useState, useEffect, useRef, useMemo } from "react";

export interface SearchableSelectOption {
  readonly value: string;
  readonly label: string;
  readonly sublabel?: string;
  readonly badge?: string;
}

export interface SearchableSelectProps {
  readonly options: Array<string | SearchableSelectOption>;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly searchPlaceholder?: string;
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly className?: string;
  readonly buttonClassName?: string;
  readonly showClear?: boolean;
  readonly id?: string;
  readonly name?: string;
}

function getButtonStateClass(disabled: boolean, isOpen: boolean): string {
  if (disabled) {
    return "opacity-60 bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 cursor-not-allowed text-slate-400";
  }
  if (isOpen) {
    return "border-[#253C7D] ring-1 ring-[#253C7D] text-slate-900 dark:text-slate-100";
  }
  return "border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-600 text-slate-800 dark:text-slate-200";
}

export function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Type to search...",
  disabled = false,
  required = false,
  className = "w-full",
  buttonClassName,
  showClear = false,
  id,
  name,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const selectRef = useRef<HTMLSelectElement>(null);

  const normalizedOptions = useMemo<SearchableSelectOption[]>(() => {
    return options.map((opt) => typeof opt === "string" ? { value: opt, label: opt } : opt);
  }, [options]);

  const selectedOption = useMemo(() => {
    return normalizedOptions.find((opt) => opt.value === value) ?? null;
  }, [normalizedOptions, value]);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => {
      return [opt.label, opt.value, opt.sublabel, opt.badge].some((field) => (field ?? "").toLowerCase().includes(q));
    });
  }, [normalizedOptions, searchQuery]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const container = containerRef.current;
      if (container && !container.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery("");
      setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [isOpen]);

  const handleSelect = (val: string) => {
    onChange(val);
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      selectRef.current?.focus();
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filteredOptions[0];
      if (target) {
        handleSelect(target.value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {required && (
        <input type="text" id={id} name={name} value={value} required readOnly className="sr-only" tabIndex={-1} />
      )}

      {showClear && value && !disabled && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear selected option"
          className="absolute right-8 top-1/2 z-10 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded cursor-pointer"
          title="Clear"
        >
          <i aria-hidden="true" className="ri-close-line text-xs" />
        </button>
      )}

      <button
        id={required ? undefined : id}
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 bg-white dark:bg-slate-900 border rounded text-xs text-left transition-colors cursor-pointer ${getButtonStateClass(disabled, isOpen)} ${buttonClassName ?? ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${!selectedOption ? "text-slate-400 dark:text-slate-500" : "font-medium"}`}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <i
            aria-hidden="true"
            className={`ri-arrow-down-s-line text-slate-400 transition-transform duration-150 ${
              isOpen ? "rotate-180 text-[#253C7D] dark:text-sky-400" : ""
            }`}
          />
        </span>
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-1 w-full min-w-[200px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in-50 zoom-in-95 duration-100">
          <div className="px-2 pb-1.5 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <i aria-hidden="true" className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                aria-label={searchPlaceholder}
                onKeyDown={handleKeyDown}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                placeholder={searchPlaceholder}
                className="w-full pl-7 pr-7 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-[#253C7D] focus:ring-1 focus:ring-[#253C7D]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <i aria-hidden="true" className="ri-close-circle-fill text-xs" />
                </button>
              )}
            </div>
          </div>

          {filteredOptions.length === 0 ? (
            <p className="px-3 py-4 text-center text-slate-400 dark:text-slate-500">No matching options found</p>
          ) : (
            <select
              ref={selectRef}
              aria-label={placeholder}
              size={Math.min(8, Math.max(2, filteredOptions.length))}
              value=""
              onChange={(event) => {
                const option = filteredOptions[Number(event.target.value)];
                if (option) handleSelect(option.value);
              }}
              className="w-full max-h-56 overflow-y-auto bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            >
              <option value="" disabled hidden>Select an option</option>
              {filteredOptions.map((option, index) => (
                <option key={`${option.value}:${option.label}:${option.sublabel ?? ""}:${option.badge ?? ""}`} value={index}>
                  {[option.label, option.badge, option.sublabel].filter(Boolean).join(" · ")}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );
}
