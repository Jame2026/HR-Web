import React from "react";
import type { MigrationLog } from "../../types";

interface MigrationHistoryListProps {
  migrationLogs: MigrationLog[];
}

export function MigrationHistoryList({ migrationLogs }: MigrationHistoryListProps) {
  if (migrationLogs.length === 0) return null;

  return (
    <div className="pt-4 border-t border-gray-100 dark:border-slate-800 text-xs">
      <h4 className="text-xs font-bold text-gray-800 dark:text-slate-200 mb-2 flex items-center gap-1.5">
        <i className="ri-history-line text-gray-400" />
        <span>Recent Migrations</span>
      </h4>
      <div className="divide-y divide-gray-100 dark:divide-slate-800">
        {migrationLogs.slice(0, 5).map((log) => (
          <div key={log.id} className="py-2 flex items-center justify-between">
            <span className="text-gray-700 dark:text-slate-300 font-medium">
              {log.source_name} &rarr; {log.target_name} ({log.user_count} users)
            </span>
            <span className="text-[10px] text-emerald-600 font-semibold px-2 py-0.5 rounded-full bg-emerald-50">
              Completed
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

