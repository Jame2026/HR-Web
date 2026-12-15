import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { DataTable, type Column } from '@/shared/components/ui/DataTable';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { DefaultAvatarSvg } from '@/components/DefaultAvatarSvg';
import { useStorageImage } from '@/hooks/useStorageImage';
import { memo, useMemo } from "react";
import type { Employee, AccountStatus, VisibleColumns, SortField, SortDirection, BiometricDeviceRef } from "../types";
import { getJobStatusBadge } from "../constants";
import { employeeDirectoryDisplay } from "../employeeDirectoryDisplay";
import { EmployeeActionDropdown } from "./table/EmployeeActionDropdown";

interface EmployeesTableViewProps {
  employees: Employee[];
  rowOffset?: number;
  accountStatus: Record<string, AccountStatus>;
  biometricDevices?: BiometricDeviceRef[];
  visibleColumns: VisibleColumns;
  sortField: SortField;
  sortDirection: SortDirection;
  canManage: boolean;
  invitingId: string | null;
  deletingId: string | null;
  tableGridStyle?: React.CSSProperties;
  showSalary?: boolean;
  onSort: (field: SortField) => void;
  onInvite: (e: Employee) => void;
  onSetUpPhoneAccount?: (e: Employee) => void;
  onDelete: (e: Employee) => void;
  onEdit?: (e: Employee) => void;
  onChangeStatus?: (e: Employee) => void;
  onDisable?: (e: Employee) => void;
  onDeactivate?: (e: Employee) => void;
}

const EmployeeAvatarCell = memo(function EmployeeAvatarCell({
  employee,
  fullName,
  employeeCode,
}: {
  employee: Employee;
  fullName: string;
  employeeCode: string;
}) {
  const avatarUrl = useStorageImage(employee.avatar_url);
  return (
    <Link to={`/employees/${employee.id}`} className="flex items-center gap-2.5 group">
      <div className="size-10 rounded-full overflow-hidden bg-muted text-foreground border border-border shrink-0 flex items-center justify-center font-bold text-[11px]">
        {employee.avatar_url ? (
          <img src={avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          <DefaultAvatarSvg />
        )}
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-foreground group-hover:text-primary transition-colors truncate leading-snug text-[13px]">
          {fullName}
        </p>
        <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
          <i className="ri-global-line text-[10px] text-muted-foreground" />
          <span>{employeeCode || "-"}</span>
        </span>
      </div>
    </Link>
  );
});

/** Preserves the employee directory grid while records are loading. */
export const EmployeesTableSkeleton = () => {
  const $ui = useAppUiText();
  return (
    <div className="w-full overflow-x-auto bg-card" aria-busy="true" aria-label={$ui("Loading employees")} role="status">
      <table className="w-full min-w-[1100px] text-left text-xs border-collapse">
        <thead className="bg-muted/60 border-b border-border">
          <tr>
            {Array.from({ length: 10 }, (_, index) => (
              <th key={index} className="px-3 py-2.5">
                <Skeleton className={index === 0 ? "mx-auto h-4 w-5" : "h-4 w-20"} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {Array.from({ length: 10 }, (_, row) => (
            <tr key={row}>
              {Array.from({ length: 10 }, (_, column) => (
                <td key={column} className="px-3 py-3.5">
                  {column === 0 ? (
                    <Skeleton className="mx-auto h-4 w-4" />
                  ) : column === 1 ? (
                    <div className="flex items-center gap-3">
                      <Skeleton className="size-10 shrink-0 rounded-full" />
                      <div className="flex flex-col gap-2">
                        <Skeleton className="h-4 w-28" />
                        <Skeleton className="h-3 w-12" />
                      </div>
                    </div>
                  ) : column === 2 ? (
                    <div className="flex flex-col gap-2">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-16" />
                    </div>
                  ) : (
                    <Skeleton className="h-4 w-20" />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <span className="sr-only">{$ui("Loading employees")}</span>
    </div>
  );
};

function mapEmployeeStatusTone(jobStatus: string): string {
  if (jobStatus === "Black List") return "REJECTED";
  if (jobStatus === "Exited") return "INACTIVE";
  return "ACTIVE";
}

export const EmployeesTableView = memo(function EmployeesTableView({
  employees,
  rowOffset = 0,
  sortField,
  sortDirection,
  canManage,
  showSalary = false,
  onSort,
  onSetUpPhoneAccount,
  onDelete,
  onEdit,
  onChangeStatus,
  onDisable,
  onDeactivate,
}: EmployeesTableViewProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();

  const columns = useMemo<Column<Employee>[]>(() => {
    const renderSortHeader = (label: string, field: SortField) => (
      <button
        type="button"
        onClick={() => onSort(field)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded text-left align-middle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      >
        <span>{label}</span>
        <AppIcon className={`ri-sort-line size-3.5 shrink-0 ${sortField === field ? 'text-primary' : 'text-muted-foreground/60'}`} />
      </button>
    );

    const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' =>
      sortField === field ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none';

    return [
    {
      header: "No.",
      className: "w-14 whitespace-nowrap text-center text-muted-foreground font-medium",
      cell: (_, idx) => rowOffset + idx + 1,
    },
    {
      header: renderSortHeader(t('employees.employee'), 'first_name'),
      ariaSort: getAriaSort('first_name'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return <EmployeeAvatarCell employee={e} fullName={row.name} employeeCode={row.code} />;
      },
    },
    {
      header: renderSortHeader(t('employees.position'), 'role'),
      ariaSort: getAriaSort('role'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return (
          <div>
            <p className="font-medium text-foreground truncate">{row.position}</p>
            <span className="inline-block mt-0.5 text-[11px] font-medium px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-card">
              {$ui(row.employmentType)}
            </span>
          </div>
        );
      },
    },
    {
      header: renderSortHeader(t('employees.division'), 'division'),
      ariaSort: getAriaSort('division'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return <p className="font-medium text-foreground truncate text-xs">{row.division}</p>;
      },
    },
    {
      header: renderSortHeader(t('employees.department'), 'department'),
      ariaSort: getAriaSort('department'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return (
          <div>
            <p className="font-medium text-foreground text-xs truncate">{row.department || "-"}</p>
            {row.site ? (
              <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
                <i className="ri-building-line text-[10px] text-muted-foreground" />
                <span>{row.site}</span>
              </span>
            ) : null}
          </div>
        );
      },
    },
    {
      header: renderSortHeader(t('employees.joinDate'), 'join_date'),
      ariaSort: getAriaSort('join_date'),
      className: "whitespace-nowrap",
      cell: (e) => employeeDirectoryDisplay(e, showSalary).joiningDate,
    },
    {
      header: t('employees.contract'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return (
          <div>
            <p className="font-medium text-foreground truncate">{$ui(row.contractType)}</p>
            <span className="text-[10px] text-muted-foreground whitespace-nowrap block">
              {row.contractPeriod.startsWith('End: ')
                ? $ui('End: {{date}}', { date: row.contractPeriod.slice(5) })
                : $ui(row.contractPeriod)}
            </span>
          </div>
        );
      },
    },
    {
      header: t('employees.rate'),
      cell: (e) => {
        const row = employeeDirectoryDisplay(e, showSalary);
        return (
          <div>
            <p className="font-mono text-foreground font-semibold text-xs">{row.rate}</p>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
                {$ui(row.salaryFrequency)}
              </span>
              <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
                {$ui(row.taxMethod)}
              </span>
            </div>
          </div>
        );
      },
    },
    {
      header: renderSortHeader(t('employees.status'), 'status'),
      ariaSort: getAriaSort('status'),
      cell: (e) => {
        const statusBadge = getJobStatusBadge(e.status);
        return (
          <div className="flex flex-col gap-1 items-start">
            <StatusBadge
              status={mapEmployeeStatusTone(statusBadge.jobStatus)}
              label={$ui(statusBadge.jobStatus)}
              size="sm"
            />
            <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-sm border border-border whitespace-nowrap leading-tight bg-muted text-muted-foreground">
              {t(`employees.status.${e.status}`, { defaultValue: statusBadge.lifecycleStatus })}
            </span>
          </div>
        );
      },
    },
    {
      header: <span className="sr-only">{t('employees.actions')}</span>,
      className: "text-center",
      cell: (e) => (
        <EmployeeActionDropdown
          employee={e}
          canManage={canManage}
          onEdit={onEdit}
          onChangeStatus={onChangeStatus}
          onSetUpPhoneAccount={onSetUpPhoneAccount}
          onDelete={onDelete}
          onDisable={onDisable}
          onDeactivate={onDeactivate}
        />
      ),
    },
  ];
  }, [
    rowOffset,
    sortField,
    sortDirection,
    showSalary,
    canManage,
    t,
    $ui,
    onSort,
    onEdit,
    onChangeStatus,
    onSetUpPhoneAccount,
    onDelete,
    onDisable,
    onDeactivate,
  ]);

  if (employees.length === 0) return null;

  return (
    <div className="p-0 md:p-0">
      <DataTable
        columns={columns}
        data={employees}
        stickyHeader
        frameless
        maxHeight="65vh"
        mobileCard={(e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          const statusBadge = getJobStatusBadge(e.status);
          return (
            <div className="flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <EmployeeAvatarCell employee={e} fullName={row.name} employeeCode={row.code} />
                <EmployeeActionDropdown
                  employee={e}
                  canManage={canManage}
                  onEdit={onEdit}
                  onChangeStatus={onChangeStatus}
                  onSetUpPhoneAccount={onSetUpPhoneAccount}
                  onDelete={onDelete}
                  onDisable={onDisable}
                  onDeactivate={onDeactivate}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-foreground truncate">{row.position}</p>
                  <p className="text-muted-foreground truncate">{row.department || row.division}</p>
                </div>
                <StatusBadge
                  status={mapEmployeeStatusTone(statusBadge.jobStatus)}
                  label={$ui(statusBadge.jobStatus)}
                  size="sm"
                />
              </div>
            </div>
          );
        }}
      />
    </div>
  );
});
