import { memo } from "react";
import type { Employee, AccountStatus, VisibleColumns, SortField, SortDirection, BiometricDeviceRef } from "../types";
import { EmployeesTableRow } from "./EmployeesTableRow";

interface EmployeesTableViewProps {
  employees: Employee[];
  accountStatus: Record<string, AccountStatus>;
  biometricDevices?: BiometricDeviceRef[];
  selectedIds: Set<string>;
  selectAll: boolean;
  visibleColumns: VisibleColumns;
  sortField: SortField;
  sortDirection: SortDirection;
  canManage: boolean;
  invitingId: string | null;
  deletingId: string | null;
  tableGridStyle?: React.CSSProperties;
  showSalary?: boolean;
  onSelectAll: () => void;
  onSelectOne: (id: string) => void;
  onSort: (field: SortField) => void;
  onInvite: (e: Employee) => void;
  onSetUpPhoneAccount?: (e: Employee) => void;
  onDelete: (e: Employee) => void;
  onEdit?: (e: Employee) => void;
  onChangeStatus?: (e: Employee) => void;
  onDisable?: (e: Employee) => void;
  onDeactivate?: (e: Employee) => void;
}

const SkeletonBlock = ({ className }: { className: string }) => (
  <div className={`animate-pulse rounded bg-slate-200 dark:bg-slate-700 ${className}`} />
);

/** Preserves the employee directory grid while records are loading. */
export const EmployeesTableSkeleton = () => (
  <div className="w-full overflow-x-auto bg-white dark:bg-slate-900" aria-busy="true" aria-label="Loading employees" role="status">
    <table className="w-full min-w-[1280px] text-left text-xs border-collapse">
      <thead className="bg-white dark:bg-slate-800/60 border-b border-slate-200/90 dark:border-slate-700/60">
        <tr>
          {Array.from({ length: 11 }, (_, index) => (
            <th key={index} className="px-3 py-2.5"><SkeletonBlock className={index < 2 ? "mx-auto h-4 w-5" : "h-4 w-20"} /></th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
        {Array.from({ length: 10 }, (_, row) => (
          <tr key={row}>
            {Array.from({ length: 11 }, (_, column) => (
              <td key={column} className="px-3 py-3.5">
                {column === 0 ? <SkeletonBlock className="mx-auto h-4 w-4" /> : column === 2 ? (
                  <div className="flex items-center gap-3"><SkeletonBlock className="h-10 w-10 shrink-0 rounded-full" /><div className="space-y-2"><SkeletonBlock className="h-4 w-28" /><SkeletonBlock className="h-3 w-12" /></div></div>
                ) : column === 3 ? <div className="space-y-2"><SkeletonBlock className="h-4 w-28" /><SkeletonBlock className="h-4 w-16" /></div> : <SkeletonBlock className="h-4 w-20" />}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <span className="sr-only">Loading employees</span>
  </div>
);

export const EmployeesTableView = memo(function EmployeesTableView({
  employees,
  selectedIds,
  selectAll,
  canManage,
  showSalary = false,
  onSelectAll,
  onSelectOne,
  onSort,
  onInvite,
  onSetUpPhoneAccount,
  onDelete,
  onEdit,
  onChangeStatus,
  onDisable,
  onDeactivate,
}: EmployeesTableViewProps) {
  return (
    <div className="w-full overflow-x-auto bg-white dark:bg-slate-900">
      <table className="w-full text-left text-xs border-collapse">
        {/* ERP Table Header matching Screenshot 2 */}
        <thead className="bg-white dark:bg-slate-800/60 border-b border-slate-200/90 dark:border-slate-700/60 text-slate-700 dark:text-slate-200 font-semibold">
          <tr>
            <th className="py-2.5 px-3 w-10 text-center">
              <input
                type="checkbox"
                checked={selectAll}
                onChange={onSelectAll}
                className="w-3.5 h-3.5 rounded border-slate-300 text-[#253C7D] focus:ring-[#253C7D] cursor-pointer"
              />
            </th>
            <th className="py-2.5 px-2 w-12 text-center text-slate-500 dark:text-slate-400 font-medium">
              No.
            </th>
            <th
              onClick={() => onSort("first_name")}
              className="py-2.5 px-3 min-w-[160px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Employee</span>
                <i className="ri-arrow-up-down-line text-slate-400 dark:text-slate-500 text-xs" />
              </div>
            </th>
            <th
              onClick={() => onSort("role")}
              className="py-2.5 px-3 min-w-[140px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Position</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th
              onClick={() => onSort("division")}
              className="py-2.5 px-3 min-w-[130px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Division</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th
              onClick={() => onSort("department")}
              className="py-2.5 px-3 min-w-[130px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Department</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th
              onClick={() => onSort("join_date")}
              className="py-2.5 px-3 min-w-[110px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Joining Date</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th className="py-2.5 px-3 min-w-[150px] select-none">
              <div className="flex items-center gap-1">
                <span>Contract</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th className="py-2.5 px-3 min-w-[120px] select-none">
              <div className="flex items-center gap-1">
                <span>Rate</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th
              onClick={() => onSort("status")}
              className="py-2.5 px-3 min-w-[100px] cursor-pointer hover:text-[#253C7D] select-none"
            >
              <div className="flex items-center gap-1">
                <span>Status</span>
                <i className="ri-arrow-up-down-line text-slate-400 text-xs" />
              </div>
            </th>
            <th className="py-2.5 px-3 w-16 text-center select-none">
              <i className="ri-settings-4-line text-slate-400 text-sm" />
            </th>
          </tr>
        </thead>

        {/* Table Body */}
        <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50 bg-white dark:bg-slate-900">
          {employees.map((e, idx) => (
            <EmployeesTableRow
              key={e.id}
              employee={e}
              index={idx}
              isSelected={selectedIds.has(e.id)}
              canManage={canManage}
              showSalary={showSalary}
              onSelectOne={onSelectOne}
              onInvite={onInvite}
              onSetUpPhoneAccount={onSetUpPhoneAccount}
              onDelete={onDelete}
              onEdit={onEdit}
              onChangeStatus={onChangeStatus}
              onDisable={onDisable}
              onDeactivate={onDeactivate}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
});
