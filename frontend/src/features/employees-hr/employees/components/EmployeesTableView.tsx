import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { memo } from "react";
import type { Employee, AccountStatus, VisibleColumns, SortField, SortDirection, BiometricDeviceRef } from "../types";
import { EmployeesTableRow } from "./EmployeesTableRow";

interface EmployeesTableViewProps {
  employees: Employee[];
  rowOffset?: number;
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
export const EmployeesTableSkeleton = () => { const $ui = useAppUiText(); return ((
  <div className="w-full overflow-x-auto bg-white" aria-busy="true" aria-label={$ui("Loading employees")} role="status">
    <table className="w-full min-w-[1280px] text-left text-xs border-collapse">
      <thead className="bg-white border-b border-border">
        <tr>
          {Array.from({ length: 11 }, (_, index) => (
            <th key={index} className="px-3 py-2.5"><SkeletonBlock className={index < 2 ? "mx-auto h-4 w-5" : "h-4 w-20"} /></th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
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
    <span className="sr-only">{$ui("Loading employees")}</span>
  </div>
)); };

export const EmployeesTableView = memo(function EmployeesTableView({
  employees,
  rowOffset = 0,
  sortField,
  sortDirection,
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
  const $ui = useAppUiText();
  const { t } = useTranslation();
  const headers: { key: string; sort?: SortField }[] = [
    { key: 'employee', sort: 'first_name' }, { key: 'position', sort: 'role' },
    { key: 'division', sort: 'division' }, { key: 'department', sort: 'department' },
    { key: 'joinDate', sort: 'join_date' }, { key: 'contract' }, { key: 'rate' }, { key: 'status', sort: 'status' },
  ];
  return (
    <div role="region" tabIndex={0} aria-label={t('employees.directory')} className="max-h-[65vh] w-full overflow-auto bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
      <table className="w-full min-w-[1100px] text-left text-[13px] border-separate border-spacing-0">
        <thead className="sticky top-0 z-10 bg-muted text-xs font-medium text-muted-foreground shadow-sm">
          <tr>
            <th scope="col" className="w-10 border-b border-border px-3 py-3 text-center">
              <input aria-label={t('employees.selectAll')} type="checkbox" checked={selectAll} onChange={onSelectAll} className="size-4 accent-primary cursor-pointer" />
            </th>
            <th scope="col" className="w-10 border-b border-border px-2 py-3 text-center">#</th>
            {headers.map(header => <th key={header.key} scope="col" aria-sort={header.sort ? (sortField === header.sort ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
              className="whitespace-nowrap border-b border-border px-3 py-3">
              {header.sort ? <button type="button" onClick={() => onSort(header.sort!)} className="flex items-center gap-2 rounded py-1 text-left hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                {t(`employees.${header.key}`)}<AppIcon className={`ri-sort-line size-3.5 ${sortField === header.sort ? 'text-primary' : 'text-muted-foreground/60'}`} />
              </button> : t(`employees.${header.key}`)}
            </th>)}
            <th scope="col" className="border-b border-border px-3 py-3 text-center"><span className="sr-only">{t('employees.actions')}</span></th>
          </tr>
        </thead>
        {/* Table Body */}
        <tbody className="bg-card">
          {employees.map((e, idx) => (
            <EmployeesTableRow
              key={e.id}
              employee={e}
              index={rowOffset + idx}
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
