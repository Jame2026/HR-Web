import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useRef, useEffect } from "react";
import type { EmployeeMovement } from "../types";
import { MovementsTableRow } from "./MovementsTableRow";

interface MovementsTableViewProps {
  movements: EmployeeMovement[];
  selectedIds?: Set<string>;
  selectAll?: boolean;
  isIndeterminate?: boolean;
  showSalary?: boolean;
  onSelectAll?: () => void;
  onSelectOne?: (id: string) => void;
  onSelectMovement: (movement: EmployeeMovement) => void;
  onEditMovement?: (movement: EmployeeMovement) => void;
  onDeleteMovement?: (movement: EmployeeMovement) => void;
}

const SkeletonCell = ({ className = "" }: { className?: string }) => (
  <div className={`h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-700 ${className}`} />
);

/** Keeps the movement table's structure visible while its records are fetched. */
export const MovementsTableSkeleton: React.FC = () => { const $ui = useAppUiText(); return ((
  <div
    className="w-full overflow-x-auto bg-white border-t border-border"
    aria-busy="true"
    aria-label={$ui("Loading change status records")}
    role="status"
  >
    <table className="w-full min-w-[1800px] text-left text-xs border-collapse">
      <thead className="bg-muted border-b border-border">
        <tr>
          {Array.from({ length: 21 }, (_, index) => (
            <th key={index} className="px-3 py-2.5">
              <SkeletonCell className={index === 0 ? "mx-auto w-4" : index === 5 ? "w-28" : "w-16"} />
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {Array.from({ length: 10 }, (_, rowIndex) => (
          <tr key={rowIndex}>
            {Array.from({ length: 21 }, (_, columnIndex) => (
              <td key={columnIndex} className="px-3 py-3.5 whitespace-nowrap">
                {columnIndex === 0 ? (
                  <SkeletonCell className="mx-auto h-4 w-4 rounded" />
                ) : columnIndex === 1 ? (
                  <SkeletonCell className="mx-auto w-3" />
                ) : columnIndex === 5 ? (
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-700" />
                    <SkeletonCell className="w-28" />
                  </div>
                ) : (
                  <SkeletonCell className={columnIndex === 3 ? "w-24" : "w-20"} />
                )}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <span className="sr-only">{$ui("Loading change status records")}</span>
  </div>
)); };

export const MovementsTableView: React.FC<MovementsTableViewProps> = ({
  movements,
  selectedIds = new Set(),
  selectAll = false,
  isIndeterminate = false,
  showSalary = false,
  onSelectAll,
  onSelectOne,
  onSelectMovement,
  onEditMovement,
  onDeleteMovement,
}) => {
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

  if (movements.length === 0) {
    return (
      <div className="bg-white border border-border rounded-none p-16 text-center shadow-xs">
        <div className="w-12 h-12 rounded-full bg-muted text-muted-foreground flex items-center justify-center mx-auto mb-3">
          <i className="ri-route-line text-2xl" />
        </div>
        <h3 className="text-sm font-semibold text-foreground">{$ui("No Change Status Records Found")}</h3>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">{$ui("No employee career changes match your current filters.")}</p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto bg-white border-t border-border">
      <table className="w-full text-left text-xs border-collapse">
        <thead className="bg-muted border-b border-border text-foreground font-semibold whitespace-nowrap text-[11px]">
          <tr>
            <th className="py-2.5 px-3 w-10 text-center">
              <input
                type="checkbox"
                checked={selectAll}
                ref={(el) => {
                  if (el) el.indeterminate = Boolean(isIndeterminate);
                }}
                onChange={onSelectAll}
                className="w-3.5 h-3.5 rounded border-input text-primary focus:ring-primary cursor-pointer"
              />
            </th>
            <th className="py-2.5 px-2 w-10 text-center text-muted-foreground font-medium">{$ui("No")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Effective date")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Status Type")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Employee Code")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Employee Name")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Division")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Department")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Position")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Business Unit")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Site")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Contract Type")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Contract Date")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Employee Level")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Employee Type")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Supervisor")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Salary")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Salary After Probation")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Remark")}</th>
            <th className="py-2.5 px-3 select-none">{$ui("Status")}</th>
            <th className="py-2.5 px-3 text-center w-12">
              <i className="ri-settings-3-line text-muted-foreground text-sm" />
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {movements.map((m, index) => (
            <MovementsTableRow
              key={m.id}
              movement={m}
              index={index}
              isSelected={selectedIds.has(m.id)}
              showSalary={showSalary}
              openDropdownId={openDropdownId}
              actionRef={actionRef}
              onSelectOne={onSelectOne}
              onToggleDropdown={(id) => setOpenDropdownId(openDropdownId === id ? null : id)}
              onSelectMovement={onSelectMovement}
              onEditMovement={onEditMovement}
              onDeleteMovement={onDeleteMovement}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
};
