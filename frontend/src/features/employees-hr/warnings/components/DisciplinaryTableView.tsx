import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext } from "react";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { DisciplinaryRecord } from "../types";
import { DisciplinaryTableRow } from "./DisciplinaryTableRow";

interface DisciplinaryTableViewProps {
  records: DisciplinaryRecord[];
  onSelectRecord: (record: DisciplinaryRecord) => void;
  onEditRecord?: (record: DisciplinaryRecord) => void;
  onVoidRecord?: (record: DisciplinaryRecord) => void;
  onDeleteRecord?: (record: DisciplinaryRecord) => void;
}

export const DisciplinaryTableView = memo(function DisciplinaryTableView({
  records,
  onSelectRecord,
  onEditRecord,
  onVoidRecord,
  onDeleteRecord,
}: DisciplinaryTableViewProps) {
  const $ui = useAppUiText();
  const { columns, hiddenColumns } = useContext(StatusPreferences);
  const showColumn = (name: ColumnName) => name === "Employee" || !hiddenColumns?.includes(name);
  const heading = (name: ColumnName, fallback: string = name) => (
    <span style={columnStyle(columns?.[name])}>{columns?.[name]?.label?.trim() || $ui(fallback)}</span>
  );
  if (records.length === 0) {
    return (
      <div className="bg-card p-14 text-center text-sm text-muted-foreground">{$ui("No warning records found")}</div>
    );
  }

  return (
    <div className="bg-card font-sans">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-border bg-muted text-foreground font-semibold text-sm whitespace-nowrap">
              {showColumn("No.") && <th className="px-4 py-2.5 w-14 text-center font-medium text-muted-foreground">{heading("No.")}</th>}
              {showColumn("Warning Type") && <th className="px-4 py-2.5 whitespace-nowrap">
                <div className="flex items-center gap-1">
                  {heading("Warning Type")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>}
              {showColumn("Warning Date") && <th className="px-4 py-2.5 whitespace-nowrap">
                <div className="flex items-center gap-1">
                  {heading("Warning Date")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>}
              <th className="px-4 py-2.5 whitespace-nowrap">
                <div className="flex items-center gap-1">
                  {heading("Employee")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>
              {showColumn("Description of Violation") && <th className="px-4 py-2.5 min-w-[220px]">
                <div className="flex items-center gap-1">
                  {heading("Description of Violation")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>}
              {showColumn("Employee Promise") && <th className="px-4 py-2.5 min-w-[220px]">
                <div className="flex items-center gap-1">
                  {heading("Employee Promise")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>}
              {showColumn("Status") && <th className="px-4 py-2.5 text-center w-28 whitespace-nowrap">
                <div className="flex items-center justify-center gap-1">
                  {heading("Status")}
                  <i className="ri-arrow-up-down-line text-muted-foreground/60 text-xs" />
                </div>
              </th>}
              <th className="px-4 py-2.5 text-right w-14"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {records.map((r, idx) => (
              <DisciplinaryTableRow
                key={r.id}
                record={r}
                index={idx + 1}
                onSelectRecord={onSelectRecord}
                onEditRecord={onEditRecord}
                onVoidRecord={onVoidRecord}
                onDeleteRecord={onDeleteRecord}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
