import React, { useState, useMemo } from "react";
import type { MissionRecord } from "../types";
import { OutsideWorkTableRow } from "../../working-outside/components/OutsideWorkTableRow";

interface OutsideWorkTableViewProps {
  records: MissionRecord[];
  onSelectRecord: (record: MissionRecord) => void;
  onCheckOut?: (record: MissionRecord) => void;
  onDeleteRecord?: (record: MissionRecord) => void;
  canManage?: boolean;
}

export function OutsideWorkTableView({
  records,
  onSelectRecord,
  onCheckOut,
  onDeleteRecord,
  canManage = true,
}: OutsideWorkTableViewProps) {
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

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto min-h-[240px]">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-3.5">Date</th>
              <th className="py-3 px-3.5">Employee</th>
              <th className="py-3 px-3.5">Position</th>
              <th className="py-3 px-3.5">Division</th>
              <th className="py-3 px-3.5">Department</th>
              <th className="py-3 px-3.5">Work Type</th>
              <th className="py-3 px-3.5">Check-in</th>
              <th className="py-3 px-3.5">Check-out</th>
              <th className="py-3 px-3.5">Duration</th>
              <th className="py-3 px-3.5">Status</th>
              <th className="py-3 px-4 text-right sticky right-0 bg-slate-50/95 dark:bg-slate-800/95 shadow-[-6px_0_8px_-4px_rgba(0,0,0,0.06)] z-10">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs text-slate-700 dark:text-slate-300">
            {records.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-slate-400">
                  <div className="flex flex-col items-center justify-center">
                    <i className="ri-map-pin-user-line text-3xl mb-2 text-slate-300 dark:text-slate-600" />
                    <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">No working outside records</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">No punch logs found for this period</p>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRecords.map((r) => (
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
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 text-xs text-slate-500 dark:text-slate-400">
        <div>
          Showing {startRecord} to {endRecord} of {records.length} records
        </div>

        {totalPages > 1 && (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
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
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <i className="ri-arrow-right-s-line text-sm" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
