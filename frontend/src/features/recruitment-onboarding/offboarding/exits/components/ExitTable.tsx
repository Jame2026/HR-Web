import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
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
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const actionRef = useRef<HTMLTableCellElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (actionRef.current && !actionRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    if (openDropdownId) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [openDropdownId]);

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
            <th className="py-3.5 px-3 w-12 text-center text-muted-foreground font-medium">{$ui("No.")}</th>
            <th className="py-3.5 px-4 min-w-[120px] select-none">{$ui("Effective Date")}</th>
            <th className="py-3.5 px-4 min-w-[120px] select-none">{$ui("Exit Type")}</th>
            <th className="py-3.5 px-4 min-w-[180px] select-none">{$ui("Employee")}</th>
            <th className="py-3.5 px-4 min-w-[140px] select-none">{$ui("Position")}</th>
            <th className="py-3.5 px-4 min-w-[120px] select-none">{$ui("Division")}</th>
            <th className="py-3.5 px-4 min-w-[150px] select-none">{$ui("Department")}</th>
            <th className="py-3.5 px-4 min-w-[150px] select-none">{$ui("Contract Type")}</th>
            <th className="py-3.5 px-4 min-w-[120px] select-none">{$ui("Rate")}</th>
            <th className="py-3.5 px-4 min-w-[160px] select-none">{$ui("Reason")}</th>
            <th className="py-3.5 px-4 min-w-[80px] select-none">{$ui("Pay Info")}</th>
            <th className="py-3.5 px-4 min-w-[90px] select-none">{$ui("Status")}</th>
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
              openDropdownId={openDropdownId}
              actionRef={actionRef}
              onToggleDropdown={(id) => setOpenDropdownId(openDropdownId === id ? null : id)}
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

