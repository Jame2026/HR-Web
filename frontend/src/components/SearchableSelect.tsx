import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/components/ui/popover";
import React, { useState, useEffect, useImperativeHandle, useRef, useMemo } from "react";

export interface SearchableSelectOption {
  readonly value: string;
  readonly label: string;
  readonly sublabel?: string;
  readonly badge?: string;
  readonly avatarUrl?: string | null;
}

export interface SearchableSelectHandle {
  open(): void;
}

export interface SearchableSelectProps {
  readonly openRef?: React.Ref<SearchableSelectHandle>;
  readonly options: Array<string | SearchableSelectOption>;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly placeholder?: string;
  readonly searchPlaceholder?: string;
  readonly onSearchChange?: (query: string) => void;
  readonly selectedLabel?: string;
  readonly disabled?: boolean;
  readonly required?: boolean;
  readonly className?: string;
  readonly buttonClassName?: string;
  readonly searchClassName?: string;
  readonly showClear?: boolean;
  readonly portalled?: boolean;
  readonly showCount?: boolean;
  readonly id?: string;
  readonly name?: string;
}

function getOptionInitials(label: string): string {
  const parts = label.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  return (label[0] || "E").toUpperCase();
}

function getButtonStateClass(disabled: boolean, isOpen: boolean): string {
  if (disabled) {
    return "opacity-60 bg-muted border-border cursor-not-allowed text-muted-foreground";
  }
  if (isOpen) {
    return "border-primary ring-1 ring-primary text-foreground";
  }
  return "border-input hover:border-slate-400 dark:hover:border-slate-600 text-foreground";
}

export function SearchableSelect({
  openRef,
  options,
  value,
  onChange,
  placeholder = "Select an option...",
  searchPlaceholder = "Type to search...",
  onSearchChange,
  selectedLabel,
  disabled = false,
  required = false,
  className = "w-full",
  buttonClassName,
  searchClassName,
  showClear = false,
  portalled = false,
  showCount = false,
  id,
  name,
}: SearchableSelectProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const normalizedOptions = useMemo<SearchableSelectOption[]>(() => {
    return options.map((opt) => typeof opt === "string" ? { value: opt, label: opt } : opt);
  }, [options]);

  const selectedOption = useMemo(() => {
    return normalizedOptions.find((opt) => opt.value === value) ?? null;
  }, [normalizedOptions, value]);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || onSearchChange) return normalizedOptions;
    return normalizedOptions.filter((opt) => {
      return [opt.label, opt.value, opt.sublabel, opt.badge].some((field) => (field ?? "").toLowerCase().includes(q));
    });
  }, [normalizedOptions, searchQuery, onSearchChange]);

  const updateSearch = (query: string) => {
    setSearchQuery(query);
    onSearchChange?.(query);
  };

  const open = () => {
    if (disabled) return;
    updateSearch("");
    setIsOpen(true);
  };

  useImperativeHandle(openRef, () => ({ open }));

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const container = containerRef.current;
      if (container && !container.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen && !portalled) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen, portalled]);

  useEffect(() => {
    if (isOpen && !portalled) {
      setSearchQuery("");
      setTimeout(() => searchInputRef.current?.focus(), 30);
    }
  }, [isOpen, portalled]);

  const handleSelect = (val: string) => {
    onChange(val);
    updateSearch("");
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const focusOption = (direction: 1 | -1) => {
    if (filteredOptions.length === 0) return;
    const currentIndex = optionRefs.current.findIndex((option) => option === document.activeElement);
    const nextIndex = currentIndex < 0
      ? direction === 1 ? 0 : filteredOptions.length - 1
      : (currentIndex + direction + filteredOptions.length) % filteredOptions.length;
    optionRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;

    if (!isOpen) {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        open();
      }
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      focusOption(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter") {
      if ((e.currentTarget as HTMLElement).dataset.optionIndex !== undefined) return;
      e.preventDefault();
      const target = filteredOptions[0];
      if (target) {
        handleSelect(target.value);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  };

  const trigger = (
    <>
      {required && (
        <input type="text" id={id} name={name} value={value} required readOnly className="sr-only" tabIndex={-1} />
      )}

      {showClear && value && !disabled && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={$ui("Clear selected option")}
          className="absolute right-8 top-1/2 z-10 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground dark:hover:text-slate-200 rounded cursor-pointer"
          title={$ui("Clear")}
        >
          <i aria-hidden="true" className="ri-close-line text-xs" />
        </button>
      )}

      <button
        ref={triggerRef}
        id={required ? undefined : id}
        type="button"
        disabled={disabled}
        onClick={() => {
          updateSearch("");
          setIsOpen((prev) => !prev);
        }}
        onKeyDown={handleKeyDown}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 bg-card border rounded text-xs text-left transition-colors cursor-pointer ${getButtonStateClass(disabled, isOpen)} ${buttonClassName ?? ""}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={`truncate ${selectedOption || selectedLabel ? "font-medium" : "text-muted-foreground"}`}>
          {selectedOption?.label || selectedLabel || placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          <i
            aria-hidden="true"
            className={`ri-arrow-down-s-line text-muted-foreground transition-transform duration-150 ${
              isOpen ? "rotate-180 text-primary dark:text-sky-400" : ""
            }`}
          />
        </span>
      </button>

    </>
  );

  const dropdown = (
    <>
      <div className="px-2 pb-1.5 border-b border-border">
        <div className="relative">
          <i aria-hidden="true" className="ri-search-line absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground text-xs pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            aria-label={$ui(searchPlaceholder)}
            onKeyDown={handleKeyDown}
            onChange={(e) => {
              updateSearch(e.target.value);
            }}
            placeholder={$ui(searchPlaceholder)}
            className={`w-full !pl-9 pr-7 py-2 bg-muted border border-border rounded-lg text-xs text-foreground placeholder-slate-400 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${searchClassName ?? ""}`}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={$ui("Clear search")}
              onClick={() => {
                updateSearch("");
                searchInputRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <i aria-hidden="true" className="ri-close-circle-fill text-xs" />
            </button>
          )}
        </div>
      </div>

      {showCount && (
        <div className="px-2 pb-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
          {filteredOptions.length} {$ui("employee")}{filteredOptions.length === 1 ? "" : "s"}
        </div>
      )}
      {filteredOptions.length === 0 ? (
        <p className="px-3 py-4 text-center text-muted-foreground">{$ui("No matching options found")}</p>
      ) : (
        <div role="listbox" aria-label={$ui(placeholder)} className="min-h-0 max-h-56 overflow-y-auto py-1">
          {filteredOptions.map((option, index) => {
            const hasAvatar = "avatarUrl" in option;
            const isSelected = option.value === value;
            return (
              <button
                key={`${option.value}:${option.label}:${option.sublabel ?? ""}:${option.badge ?? ""}`}
                ref={(element) => { optionRefs.current[index] = element; }}
                type="button"
                role="option"
                aria-selected={isSelected}
                data-option-index={index}
                onClick={() => handleSelect(option.value)}
                onKeyDown={handleKeyDown}
                className={`flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs hover:bg-accent focus:bg-accent focus:outline-none ${
                  isSelected ? "bg-blue-50 dark:bg-blue-950/60 text-[#0284c7] font-bold" : "text-foreground"
                }`}
              >
                {hasAvatar && (
                  option.avatarUrl ? (
                    <img src={option.avatarUrl} alt="" className="h-6 w-6 shrink-0 rounded-full border border-border object-cover" />
                  ) : (
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-[9px] font-bold text-foreground">
                      {getOptionInitials(option.label)}
                    </span>
                  )
                )}
                {hasAvatar ? (
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-foreground">{option.label}</span>
                    {option.sublabel && (
                      <span className="block truncate text-[10px] text-muted-foreground">{option.sublabel}</span>
                    )}
                  </span>
                ) : (
                  <span className="min-w-0 flex-1">
                    {[option.label, option.badge, option.sublabel].filter(Boolean).join(" · ")}
                  </span>
                )}
                {hasAvatar && isSelected && <i aria-hidden="true" className="ri-check-line shrink-0 font-bold text-[#0284c7]" />}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  if (portalled) {
    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverAnchor className={`relative ${className}`}>{trigger}</PopoverAnchor>
        <PopoverContent
          align="start"
          className="z-[60] flex max-h-[var(--radix-popover-content-available-height)] w-[var(--radix-popover-trigger-width)] min-w-[200px] max-w-[calc(100vw-1rem)] flex-col rounded-xl bg-card px-0 py-1.5 text-xs shadow-xl"
          onOpenAutoFocus={event => {
            event.preventDefault();
            searchInputRef.current?.focus();
          }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            triggerRef.current?.focus();
          }}
        >
          {dropdown}
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {trigger}
      {isOpen && (
        <div className="absolute left-0 top-full mt-1 w-full min-w-[200px] bg-card border border-border rounded-xl shadow-xl z-50 py-1.5 text-xs animate-in fade-in-50 zoom-in-95 duration-100">
          {dropdown}
        </div>
      )}
    </div>
  );
}
