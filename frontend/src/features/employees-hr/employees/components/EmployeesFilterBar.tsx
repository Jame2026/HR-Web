import { memo, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { FilterDropdown, filterTriggerClassName } from '@/shared/components/ui/filter-dropdown';
import { StatusPreferences } from '@/features/attendance-scheduling/attendance-logs/components/attendanceStatusPreferences';
import { filterAttributes } from '@/features/attendance-scheduling/attendance-logs/components/recordAppearance';
import { FilterFlyoutMenu } from '@/features/attendance-scheduling/attendance-logs/components/filters/FilterFlyoutMenu';
import '@/features/attendance-scheduling/attendance-logs/components/recordFilters.css';
import type { EmployeesFilterBarProps } from './filter/filterBarTypes';
import { EmployeesExportMenu } from './EmployeesExportMenu';

export const EmployeesFilterBar = memo(function EmployeesFilterBar({
  viewMode, setViewMode, search, setSearch,
  filterDivision = '', setFilterDivision = () => {}, filterDept, setFilterDept,
  filterStatus, setFilterStatus, filterJobStatus = [], setFilterJobStatus,
  filterRole = '', setFilterRole = () => {}, filterEmployeeType = '', setFilterEmployeeType = () => {},
  filterEmployeeLevel = '', setFilterEmployeeLevel = () => {}, filterBranch, setFilterBranch,
  filterWorkLocation = 'all', setFilterWorkLocation = () => {}, filterAccount, setFilterAccount,
  filterDateOption = 'all', setFilterDateOption, filterContractType = [], setFilterContractType,
  positions = [], employeeTypes, employeeLevels,
  divisions = [], depts, branches, workSites = [],
  employees = [], accountStatus = {}, onOpenImport, showSalary = false, setShowSalary,
}: EmployeesFilterBarProps) {
  const { t } = useTranslation();
  const { filters, hiddenControls } = useContext(StatusPreferences);
  const hideStatus = Boolean(hiddenControls?.includes('Status'));
  const hideShowSalary = Boolean(hiddenControls?.includes('Show Salary'));

  const hasAdvancedFilter = [
    filterBranch && filterBranch !== 'all',
    filterWorkLocation && filterWorkLocation !== 'all',
    filterDivision && filterDivision !== 'all',
    filterDept && filterDept !== 'all',
    filterRole && filterRole !== 'all',
    filterEmployeeType && filterEmployeeType !== 'all',
    filterEmployeeLevel,
  ].some(Boolean);

  const isFiltered = Boolean(
    search
    || filterStatus
    || filterAccount
    || hasAdvancedFilter
    || filterDateOption !== 'all'
    || filterContractType.length > 0
    || filterJobStatus.length > 0,
  );

  const statusOptions = [
    { value: '', label: filters?.statusLabel || t('employees.allStatuses') },
    ...['active', 'onboarding', 'on_leave', 'suspended', 'inactive'].map((status) => ({
      value: status,
      label: t(`employees.status.${status}`),
    })),
  ];

  const clearFilters = () => {
    setSearch(''); setFilterStatus(''); setFilterDivision(''); setFilterDept(''); setFilterRole('');
    setFilterEmployeeType(''); setFilterEmployeeLevel(''); setFilterBranch(''); setFilterWorkLocation('all');
    setFilterAccount(''); setFilterContractType?.([]); setFilterJobStatus?.([]); setFilterDateOption?.('all');
  };

  return (
    <div {...filterAttributes(filters)} className="border-b border-border p-4 sm:p-5">
      <div className="flex flex-col gap-2.5 md:flex-row md:flex-wrap md:items-center md:gap-2">
        <div className="relative w-full md:w-auto md:max-w-sm md:flex-1">
          <i
            aria-hidden="true"
            className="ri-search-line pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-muted-foreground dark:text-slate-300"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={t('employees.search')}
            placeholder={filters?.placeholder || t('employees.search')}
            className="h-11 w-full rounded-lg border border-border bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:border-input dark:bg-secondary dark:placeholder:text-slate-400 md:h-10"
          />
        </div>

        <div className="record-filter-actions flex flex-wrap items-center gap-2 md:ml-auto">
          {!hideStatus && (
            <FilterDropdown
              label={filters?.statusLabel || t('employees.status')}
              value={filterStatus}
              options={statusOptions}
              onChange={setFilterStatus}
            />
          )}
          <FilterFlyoutMenu
            buttonLabel={filters?.label || t('employees.filters')}
            buttonClassName={`${filterTriggerClassName} md:min-w-0 shadow-none ${hasAdvancedFilter ? 'border-primary text-primary' : ''}`}
            align="end"
            branches={branches}
            workLocations={workSites.map((site) => ({ ...site, is_default: false }))}
            divisions={divisions}
            depts={depts}
            positions={positions}
            employeeTypes={employeeTypes}
            employeeLevels={employeeLevels}
            filterBranch={filterBranch}
            setFilterBranch={setFilterBranch}
            filterWorkLocation={filterWorkLocation}
            setFilterWorkLocation={setFilterWorkLocation}
            filterDivision={filterDivision || 'all'}
            setFilterDivision={(val) => setFilterDivision(val === 'all' ? '' : val)}
            filterDepartment={filterDept || 'all'}
            setFilterDepartment={(val) => setFilterDept(val === 'all' ? '' : val)}
            filterRole={filterRole || 'all'}
            setFilterRole={(val) => setFilterRole(val === 'all' ? '' : val)}
            filterEmploymentType={filterEmployeeType || 'all'}
            setFilterEmploymentType={(val) => setFilterEmployeeType(val === 'all' ? '' : val)}
            filterEmployeeLevel={filterEmployeeLevel}
            setFilterEmployeeLevel={setFilterEmployeeLevel}
          />
          {onOpenImport && (
            <Button type="button" variant="outline" size="sm" onClick={onOpenImport} className="h-9 md:h-10">
              <AppIcon className="ri-upload-line size-4" />{t('employees.import')}
            </Button>
          )}
          <EmployeesExportMenu employees={employees} accountStatus={accountStatus} showSalary={showSalary} />
          {setShowSalary && !hideShowSalary && (
            <Button type="button" variant="ghost" size="sm" aria-pressed={showSalary} onClick={() => setShowSalary(!showSalary)} className="h-9 md:h-10">
              {t(showSalary ? 'employees.hideSalary' : 'employees.showSalary')}
            </Button>
          )}
          {isFiltered && (
            <button
              type="button"
              onClick={clearFilters}
              className="h-9 shrink-0 rounded-full border border-transparent px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary dark:text-slate-300 dark:hover:bg-secondary dark:hover:text-white md:h-10 md:rounded-lg"
            >
              {t('employees.clearFilters')}
            </button>
          )}
          <div role="group" aria-label={t('employees.view')} className="flex gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5">
            {(['table', 'grid'] as const).map((mode) => (
              <Button key={mode} type="button" size="icon-sm" variant={viewMode === mode ? 'outline' : 'ghost'}
                onClick={() => setViewMode(mode)} aria-pressed={viewMode === mode} aria-label={t(`employees.${mode}View`)}>
                <AppIcon className={`${mode === 'table' ? 'ri-table-line' : 'ri-dashboard-line'} size-4`} />
              </Button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
