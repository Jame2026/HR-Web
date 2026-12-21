import { useUiText } from "@/hooks/useUiText";
import { badgeStyle, useStatusPreferences } from "./attendance-logs/components/attendanceStatusPreferences";
import { useRecordControls } from "./attendance-logs/components/requestAppearance";

export function ScheduleSearch({ value, onChange }: Readonly<{ value: string; onChange: (value: string) => void }>) {
  const ui = useUiText();
  const { attributes, filters } = useRecordControls();
  return (
    <div {...attributes} className="relative w-full sm:max-w-md">
      <input
        type="search"
        aria-label={ui("Search")}
        placeholder={filters?.placeholder ?? ui("Search...")}
        value={value}
        onChange={event => onChange(event.target.value)}
        className="w-full rounded-xl border border-border bg-muted py-2 pl-3.5 pr-10 text-xs text-foreground focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary"
      />
      <i aria-hidden="true" className="ri-search-line pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" />
    </div>
  );
}

export function ScheduleBadge({ status, className }: Readonly<{
  status: "Active" | "Disabled" | "Overnight";
  className: string;
}>) {
  const ui = useUiText();
  const preferences = useStatusPreferences();
  const custom = preferences[status];
  return (
    <span data-custom-status className={custom ? "inline-block py-1 text-xs font-medium" : className} style={badgeStyle(custom)}>
      {preferences.labels?.[status] ?? ui(status)}
    </span>
  );
}
