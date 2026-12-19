import { useUiText } from "@/hooks/useUiText";
import { badgeStyle, useStatusPreferences, type Status } from "./attendanceStatusPreferences";
import { columnStyle, filterAttributes, type ColumnName } from "./recordAppearance";

export function useRecordColumns() {
  const ui = useUiText();
  const { columns, hiddenColumns } = useStatusPreferences();
  function columnProps(name: ColumnName) {
    const value = columns?.[name];
    return {
      hidden: hiddenColumns?.includes(name),
      style: columnStyle(value),
      "data-column-size": value?.size,
      "data-column-weight": value?.weight,
      "data-column-color": value?.color,
    };
  }
  return { columnProps, headingText: (name: ColumnName) => columns?.[name]?.label ?? ui(name) };
}

export function useRecordControls() {
  const { filters, hiddenControls } = useStatusPreferences();
  return { attributes: filterAttributes(filters), filters, hiddenControls };
}

export function RecordStatus({ label, dot, text, compact }: Readonly<{
  label: string;
  dot: string;
  text: string;
  compact?: boolean;
}>) {
  const ui = useUiText();
  const preferences = useStatusPreferences();
  const status = label as Status;
  const value = preferences.labels?.[status] ?? ui(label);
  const size = compact ? "text-[11px]" : "text-xs";
  if (preferences[status]) {
    return <span data-custom-status className={`inline-block py-1 font-medium ${size}`} style={badgeStyle(preferences[status])}>{value}</span>;
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      <span className={`font-medium ${size} ${text}`}>{value}</span>
    </span>
  );
}
