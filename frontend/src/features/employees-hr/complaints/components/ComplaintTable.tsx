import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext, useState } from "react";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { ComplaintSuggestion, ComplaintStatus } from "../types";
import { ComplaintTableRow } from "./ComplaintTableRow";

interface ComplaintTableProps {
  records: ComplaintSuggestion[];
  loading: boolean;
  onSelect: (record: ComplaintSuggestion) => void;
  onEdit: (record: ComplaintSuggestion) => void;
  onDelete: (id: string) => void;
  onUpdateStatus: (id: string, status: ComplaintStatus) => void;
  onPreviewAttachment: (url: string, name: string) => void;
}

export const ComplaintTable = memo(function ComplaintTable({
  records,
  loading,
  onSelect,
  onEdit,
  onDelete,
  onUpdateStatus,
  onPreviewAttachment,
}: ComplaintTableProps) {
  const $ui = useAppUiText();
  const { columns, hiddenColumns } = useContext(StatusPreferences);
  const showColumn = (name: ColumnName) => !hiddenColumns?.includes(name);
  const heading = (name: ColumnName, fallback: string = name) => (
    <span style={columnStyle(columns?.[name])}>{columns?.[name]?.label?.trim() || $ui(fallback)}</span>
  );
  const [sortField, setSortField] = useState<"entry_date" | "target_to" | null>("entry_date");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");

  const handleSort = (field: "entry_date" | "target_to") => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const sortedRecords = [...records].sort((a, b) => {
    if (!sortField) return 0;
    const valA = (a[sortField] || "").toLowerCase();
    const valB = (b[sortField] || "").toLowerCase();
    if (valA < valB) return sortDirection === "asc" ? -1 : 1;
    if (valA > valB) return sortDirection === "asc" ? 1 : -1;
    return 0;
  });

  return (
    <div className="bg-card min-h-[180px]">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-muted border-b border-border text-foreground font-semibold whitespace-nowrap">
            <tr>
              {showColumn("No.") && <th className="py-3.5 px-3 w-12 text-center text-muted-foreground font-medium">{heading("No.")}</th>}
              {showColumn("Filing Date") && <th
                onClick={() => handleSort("entry_date")}
                className="py-3.5 px-4 min-w-[120px] font-semibold cursor-pointer hover:text-primary select-none"
              >
                <div className="flex items-center gap-1">
                  {heading("Filing Date")}
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>}
              {showColumn("Filed by") && <th className="py-3.5 px-4 min-w-[150px] font-semibold">{heading("Filed by")}</th>}
              {showColumn("Subject") && <th className="py-3.5 px-4 min-w-[200px] font-semibold">{heading("Subject")}</th>}
              {showColumn("Complaint/Suggestion To") && <th
                onClick={() => handleSort("target_to")}
                className="py-3.5 px-4 min-w-[190px] font-semibold cursor-pointer hover:text-primary select-none"
              >
                <div className="flex items-center gap-1">
                  {heading("Complaint/Suggestion To")}
                  <i className="ri-arrow-up-down-line text-muted-foreground text-xs" />
                </div>
              </th>}
              {showColumn("Status") && <th className="py-3.5 px-4 min-w-[120px] font-semibold">{heading("Status")}</th>}
              {showColumn("Comment") && <th className="py-3.5 px-4 min-w-[160px] font-semibold">{heading("Comment")}</th>}
              <th className="py-3.5 px-4 w-14 text-center select-none">
                <i className="ri-settings-3-line text-muted-foreground text-base" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-card">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-16 text-center text-xs text-muted-foreground">
                  <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-2" />{$ui("Loading records...")}</td>
              </tr>
            ) : sortedRecords.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 text-center text-sm font-bold text-foreground">{$ui("No records found")}</td>
              </tr>
            ) : (
              sortedRecords.map((r, idx) => (
                <ComplaintTableRow
                  key={r.id}
                  r={r}
                  index={idx + 1}
                  onSelect={onSelect}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  onUpdateStatus={onUpdateStatus}
                  onPreview={onPreviewAttachment}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
});
