import { uiText as arrayUiText } from "@/i18n/ui-text";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/shared/components/ui/button';
import { Input } from '@/shared/components/ui/input';
import { AppIcon } from '@/shared/components/ui/app-icon';
import type { EmployeesFilterBarProps } from './filter/filterBarTypes';
import { EmployeesExportMenu } from './EmployeesExportMenu';
import { EmployeesAllDateFilter } from './EmployeesAllDateFilter';
import { EmployeesContractTypeFilter } from './EmployeesContractTypeFilter';
import { EmployeesJobStatusFilter } from './EmployeesJobStatusFilter';
import { EmployeesFilterDropdown } from './EmployeesFilterDropdown';
export const EmployeesFilterBar = memo(function EmployeesFilterBar({
  viewMode, setViewMode, search, setSearch, showFilters, setShowFilters, showColumnMenu, setShowColumnMenu,
  filterDivision = "", setFilterDivision = () => {}, filterDept, setFilterDept,
  filterStatus, setFilterStatus, filterJobStatus = [], setFilterJobStatus,
  filterRole = "", setFilterRole = () => {}, filterEmployeeType = "", setFilterEmployeeType = () => {},
  filterEmployeeLevel = "", setFilterEmployeeLevel = () => {}, filterBranch, setFilterBranch,
  filterWorkLocation = "all", setFilterWorkLocation = () => {}, filterAccount, setFilterAccount,
  filterDateOption = "all", setFilterDateOption, filterContractType = [], setFilterContractType,
  contractTypes, jobStatuses, positions = [], employeeTypes, employeeLevels,
  divisions = [], depts, branches, workSites = [], visibleColumns, setVisibleColumns,
  employees = [], accountStatus = {}, onOpenImport, showSalary = false, setShowSalary,
}: EmployeesFilterBarProps) {
  const $ui = useAppUiText();
  const { t } = useTranslation();
  const filterCount = [filterStatus, filterDivision, filterDept, filterRole, filterEmployeeType, filterEmployeeLevel, filterBranch, filterAccount,
    filterWorkLocation !== 'all' && filterWorkLocation, filterDateOption !== 'all' && filterDateOption,
    filterContractType.length > 0, filterJobStatus.length > 0].filter(Boolean).length;
  const clearFilters = () => {
    setSearch(''); setFilterStatus(''); setFilterDivision(''); setFilterDept(''); setFilterRole('');
    setFilterEmployeeType(''); setFilterEmployeeLevel(''); setFilterBranch(''); setFilterWorkLocation('all');
    setFilterAccount(''); setFilterContractType?.([]); setFilterJobStatus?.([]); setFilterDateOption?.('all');
  };
  return <div className="space-y-4 border-b border-border p-4 sm:p-5">
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="relative w-full lg:max-w-sm">
        <AppIcon className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
        <Input type="search" value={search} onChange={e => setSearch(e.target.value)} aria-label={t('employees.search')}
          placeholder={t('employees.search')} className="pl-9 bg-muted/30 shadow-none" />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant={showFilters ? 'secondary' : 'outline'} size="sm" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters} aria-controls="employee-directory-filters">
          <AppIcon className="ri-filter-3-line size-4" />{t('employees.filters')}{filterCount > 0 && <span className="rounded bg-primary/10 px-1.5 text-primary tabular-nums">{filterCount}</span>}
        </Button>
        {onOpenImport && <Button type="button" variant="outline" size="sm" onClick={onOpenImport}><AppIcon className="ri-upload-line size-4" />{t('employees.import')}</Button>}
        <EmployeesExportMenu employees={employees} accountStatus={accountStatus} showSalary={showSalary} />
        <div role="group" aria-label={t('employees.view')} className="ml-auto flex gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5 sm:ml-1">
          {(['table', 'grid'] as const).map(mode => <Button key={mode} type="button" size="icon-sm" variant={viewMode === mode ? 'outline' : 'ghost'}
            onClick={() => setViewMode(mode)} aria-pressed={viewMode === mode} aria-label={t(`employees.${mode}View`)}>
            <AppIcon className={`${mode === 'table' ? 'ri-table-line' : 'ri-dashboard-line'} size-4`} />
          </Button>)}
        </div>
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <select aria-label={t('employees.status')} value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="h-9 max-w-full rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <option value="">{t('employees.allStatuses')}</option>
        {['active','onboarding','on_leave','suspended','inactive'].map(status => <option key={arrayUiText(status)} value={arrayUiText(status)}>{t(`employees.status.${status}`)}</option>)}
      </select>
      {setShowSalary && <Button type="button" variant="ghost" size="sm" aria-pressed={showSalary} onClick={() => setShowSalary(!showSalary)}>{t(showSalary ? 'employees.hideSalary' : 'employees.showSalary')}</Button>}
      {(filterCount > 0 || search) && <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">{t('employees.clearFilters')}</Button>}
    </div>
    {showFilters && <div id="employee-directory-filters" data-motion="panel" className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <EmployeesFilterDropdown
            filterBranch={filterBranch} setFilterBranch={setFilterBranch}
            filterWorkLocation={filterWorkLocation} setFilterWorkLocation={setFilterWorkLocation}
            filterDivision={filterDivision} setFilterDivision={setFilterDivision}
            filterDept={filterDept} setFilterDept={setFilterDept}
            filterRole={filterRole} setFilterRole={setFilterRole}
            filterEmployeeType={filterEmployeeType} setFilterEmployeeType={setFilterEmployeeType}
            filterEmployeeLevel={filterEmployeeLevel} setFilterEmployeeLevel={setFilterEmployeeLevel}
            branches={branches} workSites={workSites} divisions={divisions}
            depts={depts} positions={positions} employeeTypes={employeeTypes} employeeLevels={employeeLevels}
          />
      <EmployeesAllDateFilter selectedOption={filterDateOption} onApplyDateFilter={setFilterDateOption} />
      <EmployeesContractTypeFilter selectedContracts={filterContractType} contractTypes={contractTypes} onApplyContractFilter={setFilterContractType} />
      <EmployeesJobStatusFilter selectedJobStatuses={filterJobStatus} jobStatuses={jobStatuses} onApplyJobStatusFilter={setFilterJobStatus} />
      <select aria-label={t('employees.accountStatus')} value={filterAccount} onChange={e => setFilterAccount(e.target.value)} className="h-9 rounded-md border border-input bg-card px-3 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <option value="">{t('employees.allAccounts')}</option><option value="has_account">{t('employees.hasAccount')}</option><option value="invited">{t('employees.invited')}</option><option value="no_account">{t('employees.noAccount')}</option>
      </select>
    </div>}
  </div>;
});
