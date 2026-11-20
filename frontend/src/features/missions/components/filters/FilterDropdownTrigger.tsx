import type { ReactNode } from "react";

interface FilterDropdownTriggerProps {
  isOpen: boolean;
  /** A non-default value is applied, so the trigger reads as active. */
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}

/** Compact outline trigger shared by the mission/working-outside filter dropdowns. */
export function FilterDropdownTrigger({ isOpen, active = false, onClick, children }: FilterDropdownTriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={isOpen}
      className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
        active
          ? "border-primary bg-primary/5 text-primary dark:bg-primary/10"
          : "border-input bg-card text-foreground hover:bg-accent"
      }`}
    >
      {children}
      <i className={`ri-arrow-down-s-line text-xs transition-transform ${isOpen ? "rotate-180" : ""}`} />
    </button>
  );
}
