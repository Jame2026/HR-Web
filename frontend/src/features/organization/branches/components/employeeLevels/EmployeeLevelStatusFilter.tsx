import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useEffect } from "react";

interface EmployeeLevelStatusFilterProps {
  statusFilter: "all" | "active" | "disabled";
  setStatusFilter: (status: "all" | "active" | "disabled") => void;
}

export function EmployeeLevelStatusFilter({
  statusFilter,
  setStatusFilter,
}: EmployeeLevelStatusFilterProps) {
  const $ui = useAppUiText();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const labelMap = {
    all: "Status",
    active: "Active",
    disabled: "Disabled",
  };

  return (
    <div className="relative inline-block text-left" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-input hover:border-[#2b8de3] text-foreground text-xs rounded-full shadow-2xs cursor-pointer transition-colors"
      >
        <span>{labelMap[statusFilter]}</span>
        <i className="ri-arrow-down-s-line text-xs text-muted-foreground" />
      </button>

      {open && (
        <div className="absolute right-0 mt-1 w-32 bg-white rounded-md shadow-lg border border-border py-1 z-50 text-xs">
          <button
            type="button"
            onClick={() => {
              setStatusFilter("all");
              setOpen(false);
            }}
            className={`w-full text-left px-3 py-1.5 hover:bg-accent cursor-pointer ${
              statusFilter === "all" ? "text-[#2b8de3] font-semibold" : "text-foreground"
            }`}
          >{$ui("All Status")}</button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("active");
              setOpen(false);
            }}
            className={`w-full text-left px-3 py-1.5 hover:bg-accent cursor-pointer ${
              statusFilter === "active" ? "text-[#2b8de3] font-semibold" : "text-foreground"
            }`}
          >{$ui("Active")}</button>
          <button
            type="button"
            onClick={() => {
              setStatusFilter("disabled");
              setOpen(false);
            }}
            className={`w-full text-left px-3 py-1.5 hover:bg-accent cursor-pointer ${
              statusFilter === "disabled" ? "text-[#2b8de3] font-semibold" : "text-foreground"
            }`}
          >{$ui("Disabled")}</button>
        </div>
      )}
    </div>
  );
}
