import { useEffect, useRef } from "react";
import { useUiText } from "@/hooks/useUiText";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar";
import { formatEmployeeDesignation, formatKhmerFullName } from "@/shared/lib/employeeName";
import type { Employee } from "../../types";

interface Props {
  id: string; selected: Employee | null; query: string; open: boolean; employees: Employee[];
  highlighted: number; onHighlight: (index: number) => void;
  onQuery: (query: string) => void; onOpen: (open: boolean) => void; onSelect: (id: string) => void;
}

/** Avatar and name of an employee in the picker. */
function EmployeeIdentity({ employee }: { employee: Employee }) {
  const name = formatKhmerFullName(employee);
  return <>
    <Avatar className="size-8 shrink-0 border border-border">
      <AvatarImage src={employee.avatar_url || undefined} alt="" />
      <AvatarFallback className="bg-sky-50 text-[10px] font-semibold text-sky-700">{name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("")}</AvatarFallback>
    </Avatar>
    <span className="min-w-0 flex-1">
      <span className="block truncate text-xs font-semibold text-foreground">{name}</span>
      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{[employee.employee_code, formatEmployeeDesignation(employee)].filter(Boolean).join(" · ")}</span>
    </span>
  </>;
}

/** Search employees without clearing the currently selected employee's draft. */
export function TimeRequestEmployeeSelect({ id, selected, query, open, employees, highlighted, onHighlight, onQuery, onOpen, onSelect }: Readonly<Props>) {
  const $ui = useUiText();
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const activeIndex = employees.length ? Math.max(0, Math.min(highlighted, employees.length - 1)) : -1;
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    if (open) listRef.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);
  const close = () => { onOpen(false); triggerRef.current?.focus(); };
  const choose = (employee: Employee) => { onSelect(employee.id); onQuery(""); close(); };
  return <div className="relative">
    <div className={`flex min-h-14 items-center rounded-xl border bg-card transition-colors ${open ? "border-sky-400 ring-2 ring-sky-100 dark:ring-sky-950" : "border-input hover:border-sky-300"}`}>
      <button ref={triggerRef} id={id} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
        onClick={() => { onQuery(""); onHighlight(0); onOpen(!open); }}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
        {selected ? <EmployeeIdentity employee={selected} /> : <>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground"><i className="ri-user-search-line text-base" aria-hidden="true" /></span>
          <span className="flex-1 text-xs text-muted-foreground">{$ui("Search employee by name or code...")}</span>
        </>}
        <i className={`ri-arrow-down-s-line shrink-0 text-base text-muted-foreground ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {selected && <button type="button" title={$ui("Clear and reselect")} aria-label={$ui("Clear and reselect")}
        onClick={() => { onSelect(""); onQuery(""); onHighlight(0); onOpen(true); inputRef.current?.focus(); }}
        className="mr-2 flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
        <i className="ri-close-line text-sm" aria-hidden="true" />
      </button>}
    </div>
    {open && <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-card shadow-xl" onKeyDown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    }}>
      <div className="border-b border-border p-2.5">
        <div className="relative">
          <i className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-sky-600" aria-hidden="true" />
          <input ref={inputRef} type="text" role="combobox" aria-label={$ui("Search employee by name or code...")}
            aria-expanded={open} aria-autocomplete="list" aria-controls={`${id}-list`} aria-activedescendant={activeIndex >= 0 ? `${id}-option-${activeIndex}` : undefined}
            value={query} onChange={(event) => { onQuery(event.target.value); onHighlight(0); }}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                if (employees.length) onHighlight((activeIndex + (event.key === "ArrowDown" ? 1 : -1) + employees.length) % employees.length);
              } else if (event.key === "Enter") { event.preventDefault(); if (activeIndex >= 0) choose(employees[activeIndex]); }
              else if (event.key === "Tab") onOpen(false);
            }} placeholder={$ui("Search employee by name or code...")}
            className="h-10 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-xs text-foreground placeholder:text-muted-foreground focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-100 dark:focus:ring-sky-950" />
        </div>
      </div>
      <div ref={listRef} id={`${id}-list`} role="listbox" aria-label={$ui("Employee Name")} className="max-h-64 overflow-y-auto p-1.5">
        {employees.length === 0 ? <p role="status" className="px-3 py-6 text-center text-xs text-muted-foreground">{$ui("No employees found.")}</p> : employees.map((employee, index) => (
          <div key={employee.id} id={`${id}-option-${index}`} role="option" aria-selected={selected?.id === employee.id} data-highlighted={activeIndex === index}
            onMouseEnter={() => onHighlight(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(employee)}
            className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 ${activeIndex === index ? "bg-sky-50 dark:bg-sky-950/40" : "hover:bg-muted/50"}`}>
            <EmployeeIdentity employee={employee} />
            {selected?.id === employee.id && <i className="ri-check-line text-base text-sky-600" aria-hidden="true" />}
          </div>
        ))}
      </div>
    </div>}
  </div>;
}
