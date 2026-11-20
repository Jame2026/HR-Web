import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useRef, useMemo } from "react";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/components/ui/popover";
import type { Employee } from "../../types";
import { getLeaveEmployeeName, getLeaveEmployeeInitials } from "../../utils/leaveDisplayUtils";
import { formatEmployeePosition } from "@/shared/lib/employeeName";

interface LeaveApproverSearchSelectProps {
  availableEmployees: Employee[];
  onAddApprover: (emp: Employee) => void;
}

export function LeaveApproverSearchSelect({
  availableEmployees,
  onAddApprover,
}: LeaveApproverSearchSelectProps) {
  const $ui = useAppUiText();
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchBarRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Filter out super admin accounts from selection
  const cleanEmployees = useMemo(() => {
    return availableEmployees.filter((e) => {
      const r = (e.role || "").toLowerCase();
      const n = getLeaveEmployeeName(e).toLowerCase();
      return !(r.includes("super admin") || r.includes("superadmin") || n.includes("superadmin"));
    });
  }, [availableEmployees]);

  const filtered = useMemo(() => {
    if (!search.trim()) return cleanEmployees;
    const q = search.toLowerCase().trim();
    return cleanEmployees.filter((e) => {
      const name = getLeaveEmployeeName(e).toLowerCase();
      const firstLast = `${e.last_name || ""} ${e.first_name || ""}`.toLowerCase();
      const role = (e.role || "").toLowerCase();
      const dept = (e.department || "").toLowerCase();
      const code = (e.employee_code || "").toLowerCase();
      return name.includes(q) || firstLast.includes(q) || role.includes(q) || dept.includes(q) || code.includes(q);
    });
  }, [cleanEmployees, search]);

  const handleSelectEmployee = (emp: Employee) => {
    onAddApprover(emp);
    setSearch("");
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && filtered.length > 0) {
      e.preventDefault();
      handleSelectEmployee(filtered[0]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative z-30 pt-1" ref={containerRef}>
      <Popover open={isOpen} onOpenChange={setIsOpen} modal={false}>
        {/* Search Input Bar */}
        <PopoverAnchor asChild>
          <div className="relative flex items-center" ref={searchBarRef}>
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none text-muted-foreground">
          <i className="ri-search-line text-sm" />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={search}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={$ui("Search employee by name, role, or department to add...")}
          className="w-full pl-9 pr-24 py-2.5 bg-white border border-border hover:border-[#0088cc] focus:border-[#0088cc] focus:ring-2 focus:ring-[#0088cc]/15 rounded-xl text-xs font-medium text-foreground placeholder-slate-400 transition-all outline-none shadow-2xs"
        />

        <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                inputRef.current?.focus();
              }}
              className="p-1 text-muted-foreground hover:text-foreground rounded-md transition-colors cursor-pointer text-xs"
              title={$ui("Clear search")}
            >
              <i className="ri-close-circle-fill text-sm" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              if (!isOpen) inputRef.current?.focus();
            }}
            className="px-2 py-1 bg-muted hover:bg-slate-200 dark:hover:bg-slate-700 text-foreground rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>{cleanEmployees.length}{" "}{$ui("staff")}</span>
            <i
              className={`ri-arrow-down-s-line text-xs transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
        </div>
        </PopoverAnchor>

        {/* Anchored Dropdown Popover */}
        <PopoverContent
          align="start"
          sideOffset={8}
          collisionPadding={8}
          avoidCollisions
          data-motion="none"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => {
            if (searchBarRef.current?.contains(event.detail.originalEvent.target as Node)) {
              event.preventDefault();
            }
          }}
          className="w-[var(--radix-popper-anchor-width)] bg-white border border-border rounded-2xl shadow-xl z-50 p-0 overflow-hidden"
        >
          {/* Header pill */}
          <div className="px-3.5 py-2 bg-muted border-b border-border flex items-center justify-between text-[11px] text-muted-foreground font-semibold">
            <span>
              {search.trim()
                ? $ui("Search results ({{value0}})", { value0: (filtered.length) })
                : $ui("Select an approver ({{value0}} available)", { value0: (filtered.length) })}
            </span>
            <span className="text-[10px] text-muted-foreground font-normal">{$ui("Click to add to step")}</span>
          </div>

          {/* List */}
          <div className="overflow-y-auto max-h-64 p-1.5 divide-y divide-slate-50 dark:divide-slate-800/60 overscroll-contain">
            {filtered.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-muted-foreground flex flex-col items-center gap-2">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-lg">
                  <i className="ri-user-search-line" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">{$ui("No employees found")}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">
                    {search ? $ui("No match for \"{{value0}}\"", { value0: (search) }) : $ui("All employees are already added")}
                  </p>
                </div>
              </div>
            ) : (
              filtered.map((e) => {
                const name = getLeaveEmployeeName(e);
                const initial = getLeaveEmployeeInitials(e);
                return (
                  <div
                    key={e.id}
                    onClick={() => handleSelectEmployee(e)}
                    className="p-2.5 rounded-xl flex items-center justify-between cursor-pointer text-xs transition-all hover:bg-sky-50/80 dark:hover:bg-slate-800/90 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {e.avatar_url ? (
                        <img
                          src={e.avatar_url}
                          alt={name}
                          className="w-8 h-8 rounded-full object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-sky-500 to-[#0088cc] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-2xs">
                          {initial}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-foreground group-hover:text-[#0088cc] transition-colors truncate">
                            {name}
                          </span>
                          {e.department && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-muted text-muted-foreground shrink-0 uppercase tracking-wide">
                              {e.department}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground font-medium truncate mt-0.5">
                          {formatEmployeePosition(e.position || e.role, (e as any).employee_level) || $ui("Staff Member")}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0088cc] text-white text-[11px] font-semibold flex items-center gap-1 opacity-0 group-hover:opacity-100 shadow-2xs transition-all transform group-hover:translate-x-0 translate-x-1">
                        <i className="ri-add-line text-xs" />
                        <span>{$ui("Add")}</span>
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
