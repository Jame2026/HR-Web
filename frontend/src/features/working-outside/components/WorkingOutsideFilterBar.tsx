import { useId, useState } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { Button } from '@/shared/components/ui/button';
import { AppIcon } from '@/shared/components/ui/app-icon';
import { FilterToolbar, filterSelectClassName } from '@/shared/components/ui/filter-toolbar';
import { MissionsFilterBar, type MissionsFilterBarProps } from '@/features/missions/components/MissionsFilterBar';

export function WorkingOutsideFilterBar(props: MissionsFilterBarProps) {
  return <>
    <div className="sm:hidden"><WorkingOutsideMobileFilterBar {...props} /></div>
    <div className="hidden sm:block"><MissionsFilterBar {...props} /></div>
  </>;
}

function WorkingOutsideMobileFilterBar({ search, onSearchChange, selectedType, onTypeChange, missionTypes,
  selectedFilter, onFilterChange, selectedStatus, onStatusChange, dateRange, onDateRangeChange,
  onExportExcel }: MissionsFilterBarProps) {
  const tx = useUiText();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [from, setFrom] = useState(dateRange.start), [to, setTo] = useState(dateRange.end);
  const count = [!!selectedType, selectedFilter !== 'all', selectedStatus !== 'all', !!(dateRange.start || dateRange.end)].filter(Boolean).length;
  const reset = () => {
    onTypeChange(''); onFilterChange('all'); onStatusChange('all');
    onDateRangeChange('all', undefined, undefined, 'All Time'); setCustom(false); setFrom(''); setTo('');
  };
  const toggle = () => { if (!open) { setFrom(dateRange.start); setTo(dateRange.end); } setOpen(value => !value); };
  return <FilterToolbar className="border-0 bg-transparent p-0 shadow-none"
    searchValue={search} onSearchChange={onSearchChange} searchPlaceholder={tx('Search...')} searchAriaLabel={tx('Search working outside records')}
    actions={<div className="flex w-full min-w-0 items-center gap-2">
      <select aria-label={tx('Working outside status')} className={`${filterSelectClassName} min-w-0 flex-1 ${selectedStatus !== 'all' ? 'border-primary/40 text-primary' : ''}`} value={selectedStatus} onChange={event => onStatusChange(event.target.value)}>
        {[['all','Status: All'],['checked_in','Checked In'],['checked_out','Checked Out'],['approved','Approved'],['pending','Pending'],['rejected','Rejected'],['voided','Voided']].map(([value,label]) => <option key={value} value={value}>{tx(label)}</option>)}
      </select>
      <Button type="button" variant="outline" size="sm" onClick={toggle} aria-expanded={open} aria-controls={id} className={count ? 'border-primary/40 text-primary' : ''}>
        <AppIcon aria-hidden="true" className="ri-filter-3-line size-4" />{tx('Filter')}{count > 0 && <span className="rounded-full bg-primary/10 px-1.5 text-[11px]">{count}</span>}<AppIcon aria-hidden="true" className={open ? 'ri-arrow-up-s-line size-4' : 'ri-arrow-down-s-line size-4'} />
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onExportExcel} title={tx('Export to Excel')}><AppIcon aria-hidden="true" className="ri-download-2-line size-4" />{tx('Export')}</Button>
    </div>}
    advancedOpen={open} advancedId={id} advancedFilters={<div className="w-full space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1 text-xs"><span className="block font-medium">{tx('Work Type')}</span><select aria-label={tx('Work Type')} className={`${filterSelectClassName} w-full`} value={selectedType} onChange={event => onTypeChange(event.target.value)}><option value="">{tx('All Work Types')}</option>{missionTypes.map(type => <option key={type} value={type}>{tx(type)}</option>)}</select></label>
        <label className="space-y-1 text-xs"><span className="block font-medium">{tx('Work Period')}</span><select aria-label={tx('Work Period')} className={`${filterSelectClassName} w-full`} value={selectedFilter} onChange={event => onFilterChange(event.target.value)}>
          {[['all','All Periods'],['daily','Full Day'],['half_day','Half Day'],['hourly','Hourly']].map(([value,label]) => <option key={value} value={value}>{tx(label)}</option>)}
        </select></label>
        <div className="space-y-1 text-xs"><label htmlFor={`${id}-date`} className="block font-medium">{tx('Date Range')}</label><select id={`${id}-date`} className={`${filterSelectClassName} w-full`} value={custom ? 'custom' : !dateRange.start && !dateRange.end ? 'all' : 'current'} onChange={event => {
          const preset = event.target.value; setCustom(preset === 'custom');
          if (preset === 'custom') { setFrom(dateRange.start); setTo(dateRange.end); } else onDateRangeChange(preset);
        }}>{(dateRange.start || dateRange.end) && <option value="current" disabled>{dateRange.label || tx('Date Range')}</option>}{[['all','All Time'],['today','Today'],['this_month','This Month'],['last_month','Last Month'],['this_year','This Year'],['custom','Custom Range']].map(([value,label]) => <option key={value} value={value}>{tx(label)}</option>)}</select></div>
      </div>
      {custom && <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <label className="space-y-1 text-xs"><span className="block font-medium">{tx('From Date')}</span><input aria-label={tx('From Date')} type="date" className={`${filterSelectClassName} w-full min-w-0`} value={from} onChange={event => setFrom(event.target.value)} /></label>
        <label className="space-y-1 text-xs"><span className="block font-medium">{tx('To Date')}</span><input aria-label={tx('To Date')} type="date" className={`${filterSelectClassName} w-full min-w-0`} value={to} onChange={event => setTo(event.target.value)} /></label>
        <Button type="button" size="sm" disabled={!from || !to} onClick={() => { onDateRangeChange('custom', from, to); setCustom(false); }}>{tx('Apply Dates')}</Button>
      </div>}
      <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
        <Button type="button" variant="ghost" size="sm" onClick={reset} disabled={!count && !custom}>{tx('Clear Filters')}</Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>{tx('Done')}</Button>
      </div>
    </div>} />;
}
