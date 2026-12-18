import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";

export interface FilterDropdownOption {
  value: string;
  label: string;
  color?: string;
}

export const filterTriggerClassName =
  "flex h-9 shrink-0 cursor-pointer items-center justify-between gap-2 rounded-full border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:border-muted-foreground/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:hover:border-primary/60 md:h-10 md:min-w-[140px] md:rounded-lg md:text-[13px]";

export function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: Readonly<{
  label: string;
  value: string;
  options: FilterDropdownOption[];
  onChange: (value: string) => void;
}>) {
  const selectedLabel = options.find((option) => option.value === value)?.label || options[0]?.label || "";

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={label} title={selectedLabel} className={filterTriggerClassName}>
          <span className="max-w-[160px] truncate">{selectedLabel}</span>
          <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground dark:text-slate-300" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] min-w-[180px] overflow-y-auto rounded-lg border-border bg-card p-1 shadow-lg"
      >
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value} className="rounded-[4px] text-xs">
              {option.color && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 inline-block h-2 w-2 shrink-0 rounded-[2px] align-middle"
                  style={{ backgroundColor: option.color }}
                />
              )}
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
