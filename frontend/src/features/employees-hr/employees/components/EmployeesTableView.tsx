import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { DataTable, type Column } from '@/shared/components/ui/DataTable';
import { StatusBadge } from '@/shared/components/ui/StatusBadge';
import { Skeleton } from '@/shared/components/ui/skeleton';
import { DefaultAvatarSvg } from '@/components/DefaultAvatarSvg';
import { useStorageImage } from '@/hooks/useStorageImage';
import { memo, useContext, useMemo } from "react";
import { badgeStyle, StatusPreferences, type Status as PreferenceStatus } from "@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences";
import { columnStyle, type ColumnName } from "@/features/attendance-scheduling/attendance-logs/components/recordAppearance";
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
  const preferences = useContext(StatusPreferences);

  const columns = useMemo<Column<Employee>[]>(() => {
    const colStyle = (name: ColumnName) => columnStyle(preferences.columns?.[name]);
    const colLabel = (name: ColumnName, fallback: string) => preferences.columns?.[name]?.label?.trim() || fallback;
    const isHidden = (name: ColumnName) => name !== "Employee" && Boolean(preferences.hiddenColumns?.includes(name));
    const withColStyle = (name: ColumnName, node: React.ReactNode) => {
      const style = colStyle(name);
      return style ? <div style={style}>{node}</div> : node;
    };

    const renderSortHeader = (label: string, field: SortField, name: ColumnName) => (
      <button
        type="button"
        onClick={() => onSort(field)}
        style={colStyle(name)}
        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded text-left align-middle hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
      >
        <span>{colLabel(name, label)}</span>
        <AppIcon className={`ri-sort-line size-3.5 shrink-0 ${sortField === field ? 'text-primary' : 'text-muted-foreground/60'}`} />
      </button>
    );

    const getAriaSort = (field: SortField): 'ascending' | 'descending' | 'none' =>
      sortField === field ? (sortDirection === 'asc' ? 'ascending' : 'descending') : 'none';

    const allCols: Array<{ key?: ColumnName; col: Column<Employee> }> = [
    {
      key: "No.",
      col: {
        header: withColStyle("No.", colLabel("No.", "No.")),
        className: "w-14 lg:w-[4%] whitespace-nowrap text-center text-muted-foreground font-medium",
        cell: (_, idx) => withColStyle("No.", rowOffset + idx + 1),
      },
    },
    {
      key: "Employee",
      col: {
        header: renderSortHeader(t('employees.employee'), 'first_name', 'Employee'),
        className: "lg:w-[17%] min-w-0",
        ariaSort: getAriaSort('first_name'),
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Employee", <EmployeeAvatarCell employee={e} fullName={row.name} employeeCode={row.code} />);
        },
      },
    },
    {
      key: "Position",
      col: {
        header: renderSortHeader(t('employees.position'), 'role', 'Position'),
        className: "lg:w-[14%] min-w-0",
        ariaSort: getAriaSort('role'),
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Position", (
            <div className="min-w-0">
              <p className="font-medium text-foreground truncate">{row.position}</p>
              <span className="inline-block mt-0.5 max-w-full truncate text-[11px] font-medium px-1.5 py-0.5 rounded border border-border text-muted-foreground bg-card">
                {$ui(row.employmentType)}
              </span>
            </div>
          ));
        },
      },
    },
    {
      key: "Division",
      col: {
        header: renderSortHeader(t('employees.division'), 'division', 'Division'),
        className: "lg:w-[10%] min-w-0",
        ariaSort: getAriaSort('division'),
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Division", <p className="font-medium text-foreground truncate text-xs">{row.division}</p>);
        },
      },
    },
    {
      key: "Department",
      col: {
        header: renderSortHeader(t('employees.department'), 'department', 'Department'),
        className: "lg:w-[13%] min-w-0",
        ariaSort: getAriaSort('department'),
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Department", (
            <div className="min-w-0">
              <p className="font-medium text-foreground text-xs truncate">{row.department || "-"}</p>
              {row.site ? (
                <span className="inline-flex items-center gap-1 mt-0.5 max-w-full truncate px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-foreground font-mono">
                  <i className="ri-building-line shrink-0 text-[10px] text-muted-foreground" />
                  <span className="truncate">{row.site}</span>
                </span>
              ) : null}
            </div>
          ));
        },
      },
    },
    {
      key: "Join Date",
      col: {
        header: renderSortHeader(t('employees.joinDate'), 'join_date', 'Join Date'),
        ariaSort: getAriaSort('join_date'),
        className: "lg:w-[9%] whitespace-nowrap",
        cell: (e) => withColStyle("Join Date", employeeDirectoryDisplay(e, showSalary).joiningDate),
      },
    },
    {
      key: "Contract",
      col: {
        header: withColStyle("Contract", colLabel("Contract", t('employees.contract'))),
        className: "lg:w-[9%] min-w-0",
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Contract", (
            <div className="min-w-0">
              <p className="font-medium text-foreground truncate">{$ui(row.contractType)}</p>
              <span className="text-[10px] text-muted-foreground truncate block">
                {row.contractPeriod.startsWith('End: ')
                  ? $ui('End: {{date}}', { date: row.contractPeriod.slice(5) })
                  : $ui(row.contractPeriod)}
              </span>
            </div>
          ));
        },
      },
    },
    {
      key: "Rate",
      col: {
        header: withColStyle("Rate", colLabel("Rate", t('employees.rate'))),
        className: "lg:w-[9%] min-w-0",
        cell: (e) => {
          const row = employeeDirectoryDisplay(e, showSalary);
          return withColStyle("Rate", (
            <div className="min-w-0">
              <p className="font-mono text-foreground font-semibold text-xs truncate">{row.rate}</p>
              <div className="flex flex-wrap items-center gap-1 mt-1">
                <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
                  {$ui(row.salaryFrequency)}
                </span>
                <span className="text-[10px] font-normal px-1.5 py-0.5 rounded bg-muted text-muted-foreground leading-tight whitespace-nowrap">
                  {$ui(row.taxMethod)}
                </span>
              </div>
            </div>
          ));
        },
      },
    },
    {
      key: "Status",
      col: {
        header: renderSortHeader(t('employees.status'), 'status', 'Status'),
        className: "lg:w-[11%] min-w-0",
        ariaSort: getAriaSort('status'),
        cell: (e) => {
          const statusBadge = getJobStatusBadge(e.status);
          const prefKey = statusBadge.jobStatus as PreferenceStatus;
          const customStyle = badgeStyle(preferences[prefKey]);
          const label = preferences.labels?.[prefKey] || $ui(statusBadge.jobStatus);
          return withColStyle("Status", (
            <div className="flex flex-col gap-1 items-start">
              {customStyle ? (
                <span className="inline-block py-1 text-xs font-medium" style={customStyle}>{label}</span>
              ) : (
                <StatusBadge
                  status={mapEmployeeStatusTone(statusBadge.jobStatus)}
                  label={label}
                  size="sm"
                />
              )}
              <span className="inline-block text-[11px] font-medium px-2 py-0.5 rounded-sm border border-border whitespace-nowrap leading-tight bg-muted text-muted-foreground">
                {t(`employees.status.${e.status}`, { defaultValue: statusBadge.lifecycleStatus })}
              </span>
            </div>
          ));
        },
      },
    },
    {
      col: {
        header: <span className="sr-only">{t('employees.actions')}</span>,
        className: "w-10 lg:w-[4%] text-center",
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
    },
  ];
    return allCols.filter((item) => !item.key || !isHidden(item.key)).map((item) => item.col);
  }, [
    rowOffset,
    sortField,
    sortDirection,
    showSalary,
    canManage,
    preferences,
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
        fitScreen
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
                {(() => {
                  const prefKey = statusBadge.jobStatus as PreferenceStatus;
                  const customStyle = badgeStyle(preferences[prefKey]);
                  const label = preferences.labels?.[prefKey] || $ui(statusBadge.jobStatus);
                  return customStyle ? (
                    <span className="inline-block py-1 text-xs font-medium" style={customStyle}>{label}</span>
                  ) : (
                    <StatusBadge
                      status={mapEmployeeStatusTone(statusBadge.jobStatus)}
                      label={label}
                      size="sm"
                    />
                  );
                })()}
              </div>
            </div>
          );
        }}
      />
    </div>
  );
});
