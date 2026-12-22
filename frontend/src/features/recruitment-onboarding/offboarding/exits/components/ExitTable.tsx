import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useContext } from "react";
import { StatusPreferences } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
import type { EmployeeExit } from "../types";
import { ExitTableRow } from "./ExitTableRow";
import type { ExitStatusTypeSetting } from "../settings/types";

interface ExitTableProps {
  exits: EmployeeExit[];
  loading: boolean;
  showSalary?: boolean;
  canManage?: boolean;
  canCreateExit?: boolean;
  onEdit: (exit: EmployeeExit) => void;
  onDelete: (id: string) => void;
  onRecord: () => void;
  onView?: (exit: EmployeeExit) => void;
  onInterview?: (exit: EmployeeExit) => void;
  onRecover?: (exit: EmployeeExit) => void;
  statusTypes?: ExitStatusTypeSetting[];
}

export const ExitTable = memo(function ExitTable({
  exits,
  loading,
  showSalary = false,
  canManage = false,
  canCreateExit = false,
  onEdit,
  onDelete,
  onRecord,
  onView = () => {},
  onInterview,
  onRecover,
  statusTypes,
}: ExitTableProps) {
  const $ui = useAppUiText();
  const { columns, hiddenColumns } = useContext(StatusPreferences);
  const showColumn = (name: ColumnName) => name === "Employee" || !hiddenColumns?.includes(name);
  const heading = (name: ColumnName, fallback: string = name) => (
    <span style={columnStyle(columns?.[name])}>{columns?.[name]?.label?.trim() || $ui(fallback)}</span>
  );

  if (loading) {
    return (
      <div className="bg-white border border-border flex items-center justify-center py-20">
        <div className="flex flex-col items-center gap-2">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-muted-foreground">{$ui("Loading exit records…")}</p>
        </div>
      </div>
    );
  }

  if (exits.length === 0) {
    return (
      <div className="bg-white border border-border p-16 text-center shadow-xs">
        <div className="w-12 h-12 rounded-full bg-muted text-muted-foreground flex items-center justify-center mx-auto mb-3">
          <i className="ri-logout-box-r-line text-2xl" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">{$ui("No Exit Records Found")}</h3>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No employee departures match your current filters.")}</p>
        {(canManage || canCreateExit) && (
          <button
            onClick={onRecord}
            className="mt-4 px-4 py-2 bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-semibold rounded-sm transition-colors cursor-pointer"
          >{$ui("Create First Exit")}</button>
        )}
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto bg-white border-t border-border">
      <table className="w-full min-w-[2000px] text-left text-sm border-collapse">
        <thead className="bg-muted border-b border-border text-foreground font-semibold whitespace-nowrap text-sm">
          <tr>
            {showColumn("No.") && <th className="py-3.5 px-3 w-12 text-center text-muted-foreground font-medium">{heading("No.")}</th>}
            {showColumn("Effective date") && <th className="py-3.5 px-4 min-w-[120px] select-none">{heading("Effective date", "Effective Date")}</th>}
            {showColumn("Exit Type") && <th className="py-3.5 px-4 min-w-[120px] select-none">{heading("Exit Type")}</th>}
            <th className="py-3.5 px-4 min-w-[180px] select-none">{heading("Employee")}</th>
            {showColumn("Position") && <th className="py-3.5 px-4 min-w-[140px] select-none">{heading("Position")}</th>}
            {showColumn("Division") && <th className="py-3.5 px-4 min-w-[120px] select-none">{heading("Division")}</th>}
            {showColumn("Department") && <th className="py-3.5 px-4 min-w-[150px] select-none">{heading("Department")}</th>}
            {showColumn("Contract Type") && <th className="py-3.5 px-4 min-w-[150px] select-none">{heading("Contract Type")}</th>}
            {showColumn("Rate") && <th className="py-3.5 px-4 min-w-[120px] select-none">{heading("Rate")}</th>}
            {showColumn("Reason") && <th className="py-3.5 px-4 min-w-[160px] select-none">{heading("Reason")}</th>}
            {showColumn("Pay Info") && <th className="py-3.5 px-4 min-w-[80px] select-none">{heading("Pay Info")}</th>}
            {showColumn("Status") && <th className="py-3.5 px-4 min-w-[90px] select-none">{heading("Status")}</th>}
            <th className="py-3.5 px-4 text-center w-14">
              <i className="ri-settings-3-line text-muted-foreground text-base" />
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {exits.map((ex, index) => (
            <ExitTableRow
              key={ex.id}
              exitItem={ex}
              index={index}
              showSalary={showSalary}
              canManage={canManage}
              onView={onView}
              onEdit={onEdit}
              onDelete={onDelete}
              onInterview={onInterview}
              onRecover={onRecover}
              statusTypes={statusTypes}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
});

