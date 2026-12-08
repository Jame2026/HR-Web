import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useState, useMemo } from "react";
import type { MissionRecord } from "@/features/missions";
import { OutsideWorkTableRow } from "./OutsideWorkTableRow";

interface OutsideWorkTableViewProps {
  records: MissionRecord[];
  onSelectRecord: (record: MissionRecord) => void;
  onCheckOut?: (record: MissionRecord) => void;
  onDeleteRecord?: (record: MissionRecord) => void;
  canManage?: boolean;
  scopedOutCount?: number;
  activeBranchName?: string | null;
  branchScoped?: boolean;
}

export function OutsideWorkTableView({
  records,
  onSelectRecord,
  onCheckOut,
  onDeleteRecord,
  canManage = true,
  scopedOutCount = 0,
  activeBranchName = null,
  branchScoped = false,
}: OutsideWorkTableViewProps) {
  const $ui = useAppUiText();
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(records.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return records.slice(start, start + pageSize);
  }, [records, safePage, pageSize]);

  const startRecord = records.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endRecord = Math.min(safePage * pageSize, records.length);

  // The empty state must live outside the horizontally scrolling table: the table is
  // ~950px wide, so a cell centered on it lands far outside a 390px viewport.
  if (records.length === 0) {
    return (
      <div className="hidden bg-white border border-border rounded-2xl shadow-xs overflow-hidden sm:block">
        <div className="flex min-h-[240px] flex-col items-center justify-center px-5 py-12 text-center text-muted-foreground">
          <i className={`${scopedOutCount > 0 || branchScoped ? "ri-filter-3-line" : "ri-map-pin-user-line"} mb-2 text-3xl text-slate-300 dark:text-foreground`} />
          {scopedOutCount > 0 ? (
            <>
              <p className="text-sm font-semibold text-foreground">
                {$ui(scopedOutCount === 1 ? "{{value0}} record is outside your branch" : "{{value0}} records are outside your branch", { value0: scopedOutCount.toLocaleString() })}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeBranchName
                  ? $ui("You are viewing {{value0}}. Switch branch to see records from other locations.", { value0: activeBranchName })
                  : $ui("Switch branch to see records from other locations.")}
              </p>
            </>
          ) : branchScoped ? (
            <>
              <p className="text-sm font-semibold text-foreground">{$ui("No working outside records for your branch")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {activeBranchName
                  ? $ui("You are viewing {{value0}}. Switch branch to see records from other locations.", { value0: activeBranchName })
                  : $ui("Switch branch to see records from other locations.")}
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-foreground">{$ui("No working outside records")}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{$ui("No punch logs found for this period")}</p>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-border rounded-2xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto min-h-[240px]">
        <table className="w-full text-left border-collapse">
          <thead className="max-sm:[&_th]:whitespace-nowrap">
            <tr className="bg-muted border-b border-border text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <th className="py-3 px-3.5">{$ui("Date")}</th>
              <th className="py-3 px-3.5">{$ui("Employee")}</th>
              <th className="py-3 px-3.5">{$ui("Position")}</th>
              <th className="py-3 px-3.5">{$ui("Division")}</th>
              <th className="py-3 px-3.5">{$ui("Department")}</th>
              <th className="py-3 px-3.5">{$ui("Work Type")}</th>
              <th className="py-3 px-3.5">{$ui("Check-in")}</th>
              <th className="py-3 px-3.5">{$ui("Check-out")}</th>
              <th className="py-3 px-3.5">{$ui("Duration")}</th>
              <th className="py-3 px-3.5">{$ui("Status")}</th>
              <th className="py-3 px-4 text-right sticky right-0 bg-muted shadow-[-6px_0_8px_-4px_rgba(0,0,0,0.06)] z-10">{$ui("Action")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs text-foreground">
            {paginatedRecords.map((r) => (
              <OutsideWorkTableRow
                key={r.id}
                record={r}
                isMenuOpen={openMenuId === r.id}
                onToggleMenu={() => setOpenMenuId((prev) => (prev === r.id ? null : r.id))}
                onCloseMenu={() => setOpenMenuId(null)}
                onSelectRecord={onSelectRecord}
                onCheckOut={onCheckOut}
                onDeleteRecord={onDeleteRecord}
                canManage={canManage}
              />
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-border bg-muted text-xs text-muted-foreground">
        <div>{$ui("Showing")}{startRecord}{" "}{$ui("to")}{" "}{endRecord}{" "}{$ui("of")}{" "}{records.length}{$ui("records")}</div>

        {totalPages > 1 && (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <i className="ri-arrow-left-s-line text-sm" />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                type="button"
                onClick={() => setCurrentPage(page)}
                className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                  safePage === page
                    ? "bg-[#0284c7] text-white shadow-2xs"
                    : "text-foreground hover:bg-accent"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-border bg-white text-foreground hover:bg-accent disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <i className="ri-arrow-right-s-line text-sm" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
