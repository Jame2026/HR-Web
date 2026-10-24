import { memo } from "react";

interface MatrixFooterProps {
  totalSystemModules: number;
  totalRoles: number;
}

export const MatrixFooter = memo(function MatrixFooter({
  totalSystemModules,
  totalRoles,
}: MatrixFooterProps) {
  return (
    <div className="p-3 border-t border-gray-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-xs text-gray-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-900/40">
      <div className="flex items-center gap-2">
        <i className="ri-checkbox-circle-line text-[#253C7D] dark:text-sky-400" />
        <span>
          Total: <b>{totalSystemModules} System Modules</b> · Check or uncheck permissions individually or in groups
        </span>
      </div>
      <div className="flex items-center gap-3 font-semibold text-gray-700 dark:text-slate-300">
        <span>5 Canonical Categories · {totalRoles} Total Positions</span>
      </div>
    </div>
  );
});
