import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { useAssetFilterCatalogs } from '../../hooks/useAssetFilterCatalogs';
import { AssetSearchInput } from '../shared/AssetSearchInput';
import { AssetBusinessUnitSelect } from '../shared/AssetBusinessUnitSelect';
import { AssetBulkActionMenu } from "../assets/AssetBulkActionMenu";
import { AssetExportMenu } from "../assets/AssetExportMenu";
import type { AssetExportFormat } from "../../exportUtils";
import { AssetSelect } from '@/features/it-assets-tools/it/components/shared/AssetSelect';
import { useUiText } from '@/hooks/useUiText';
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/components/ui/popover';
import {
    historyActionLabel,
    type AssetHistoryRow,
    type HistoryFilters,
    type HistorySearchField,
} from './assetHistoryRows';

interface Props {
    searchField: HistorySearchField;
    onSearchField: (field: HistorySearchField) => void;
    searchInput: string;
    onSearchInput: (value: string) => void;
    onSearch: () => void;
    filters: HistoryFilters;
    onFilters: (patch: Partial<HistoryFilters>) => void;
    onClearFilters: () => void;
    rows: AssetHistoryRow[];
    categoryNames: string[];
    canExport: boolean;
    selectedIds: string[];
    onSelectAll: () => void;
    onClearSelection: () => void;
    onExport: (format: AssetExportFormat) => Promise<void>;
}
const SEARCH_FIELDS: [HistorySearchField, string][] = [
    ['name', 'Asset Model'],
    ['category', 'Category'],
    ['tag', 'Tag'],
    ['serialNumber', 'Serial Number'],
];

export function AssetHistoryToolbar({
    searchField,
    onSearchField,
    searchInput,
    onSearchInput,
    onSearch,
    filters,
    onFilters,
    onClearFilters,
    rows,
    categoryNames,
    canExport,
    selectedIds,
    onSelectAll,
    onClearSelection,
    onExport,
}: Props) {
    const $ui = useUiText();
    const catalogs = useAssetFilterCatalogs(false, true);
    const savedOptions = { action: [], category: categoryNames, condition: catalogs.conditions, site: catalogs.sites };
    const fieldClass =
        'w-full rounded-lg border border-input bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
    const buttonClass =
        'inline-flex min-h-9 items-center gap-2 rounded-lg border border-primary/30 bg-white px-3 py-1.5 text-xs text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
    const active = [filters.action, filters.category, filters.condition, filters.site].some((value) => value !== 'all');
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <form role="search"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSearch();
                }}
                className="flex w-full min-w-0 flex-wrap items-center gap-3 sm:max-w-xl sm:flex-nowrap"
            >
                <label htmlFor="history-search-field" className="sr-only">
                    {$ui('Search by')}
                </label>
                <AssetSelect
                    id="history-search-field"
                    value={searchField}
                    onChange={(event) => onSearchField(event.target.value as HistorySearchField)}
                    className="w-full min-w-0 shrink-0 text-sm sm:w-40"
                >
                    {SEARCH_FIELDS.map(([value, label]) => (
                        <option key={value} value={value}>
                            {$ui(label)}
                        </option>
                    ))}
                </AssetSelect>
                <AssetSearchInput id="history-search" value={searchInput} onValueChange={onSearchInput}
                    aria-label={$ui('Search history')} />
            </form>
            <div className="flex flex-wrap items-center gap-2">
                <AssetBusinessUnitSelect onChange={onClearSelection} />
                {canExport && <AssetBulkActionMenu selectedAssetIds={selectedIds}
                    onSelectAll={onSelectAll} onClearSelection={onClearSelection} />}
                <AssetExportMenu disabled={!canExport} onExport={onExport} />
                <Popover>
                    <PopoverTrigger asChild>
                        <button type="button" className={buttonClass}>
                            <i className="ri-calendar-line" aria-hidden="true" />
                            {filters.from || filters.to
                                ? `${filters.from || '…'} – ${filters.to || '…'}`
                                : $ui('Date Range')}
                        </button>
                    </PopoverTrigger>
                    <PopoverContent data-asset-popup="" align="end" className="max-w-[calc(100vw-32px)] space-y-3">
                        <div>
                            <label htmlFor="history-date-from" className="mb-1 block text-xs">
                                {$ui('From')}
                            </label>
                            <DatePickerDMY prefillTodayOnFocus={false}
                                id="history-date-from"
                                max={filters.to || undefined}
                                value={filters.from}
                                onChange={(dateValue) => onFilters({ from: dateValue })}
                                className={`${fieldClass} pr-9`}
                            />
                        </div>
                        <div>
                            <label htmlFor="history-date-to" className="mb-1 block text-xs">
                                {$ui('To')}
                            </label>
                            <DatePickerDMY prefillTodayOnFocus={false}
                                id="history-date-to"
                                min={filters.from || undefined}
                                value={filters.to}
                                onChange={(dateValue) => onFilters({ to: dateValue })}
                                className={`${fieldClass} pr-9`}
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => onFilters({ from: '', to: '' })}
                            className="text-xs text-primary"
                        >
                            {$ui('Clear Dates')}
                        </button>
                    </PopoverContent>
                </Popover>
                <Popover>
                    <PopoverTrigger asChild>
                        <button type="button" className={buttonClass}>
                            {$ui('Filter')}
                            {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />}
                            <i className="ri-arrow-down-s-line" aria-hidden="true" />
                        </button>
                    </PopoverTrigger>
                    <PopoverContent data-asset-popup="" align="end" className="max-w-[calc(100vw-32px)] space-y-3">
                        {(
                            [
                                ['action', 'Activity'],
                                ['category', 'Category'],
                                ['condition', 'Condition'],
                                ['site', 'Site'],
                            ] as const
                        ).map(([key, label]) => (
                            <div key={key}>
                                <label htmlFor={`history-filter-${key}`} className="mb-1 block text-xs">
                                    {$ui(label)}
                                </label>
                                <AssetSelect
                                    id={`history-filter-${key}`}
                                    value={filters[key]}
                                    onChange={(event) => onFilters({ [key]: event.target.value })}
                                    className={fieldClass}
                                >
                                    <option value="all">{$ui('All')}</option>
                                    {[...new Set([...savedOptions[key], ...rows.map((row) => row[key])].filter(Boolean))].sort().map((value) => (
                                        <option key={value} value={value}>
                                            {key === 'action' ? $ui(historyActionLabel(value)) : value}
                                        </option>
                                    ))}
                                </AssetSelect>
                            </div>
                        ))}
                        <button type="button" onClick={onClearFilters} className="text-xs text-primary">
                            {$ui('Clear Filters')}
                        </button>
                    </PopoverContent>
                </Popover>
            </div>
        </div>
    );
}
