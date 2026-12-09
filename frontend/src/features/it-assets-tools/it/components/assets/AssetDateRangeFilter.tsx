import { DatePickerDMY } from '@/components/common/DatePickerDMY';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useId, useState } from "react";
import { ALL_ASSET_DATES, assetDateRangeBounds, assetDateRanges } from "../../inventoryFilters";
import { Popover, PopoverTrigger, PopoverContent } from "@/shared/components/ui/popover";

interface AssetDateRangeFilterProps {
    dateRangeLabel?: string;
    setDateRangeLabel?: (label: string) => void;
}

export const AssetDateRangeFilter = memo(function AssetDateRangeFilter({
    dateRangeLabel = ALL_ASSET_DATES,
    setDateRangeLabel,
}: AssetDateRangeFilterProps) {
    const $ui = useAppUiText();
    const id = useId();
    const [open, setOpen] = useState(false);
    const [custom, setCustom] = useState(false);
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const active = dateRangeLabel !== ALL_ASSET_DATES;
    const selectRange = (range: string) => {
        setDateRangeLabel?.(range);
        setOpen(false);
    };
    const displayDate = (day: string) => day.split('-').reverse().join('/');
    return (
        <div className="relative min-w-0 max-w-full">
            <Popover open={open} onOpenChange={(next) => {
                if (next) {
                    setCustom(false);
                    const bounds = assetDateRangeBounds(dateRangeLabel);
                    setFrom(bounds.from);
                    setTo(bounds.to);
                }
                setOpen(next);
            }}>
                <PopoverTrigger asChild>
                    <button
                        type="button"
                        disabled={!setDateRangeLabel}
                        title={`${$ui('Purchase Date')}: ${$ui(dateRangeLabel)}`}
                        aria-label={$ui('Date')}
                        className={`inline-flex h-10 max-w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-primary/50' : 'border-input'}`}
                    >
                        <i className="ri-calendar-line shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="shrink-0 font-medium">{$ui('Date')}</span>
                        <i className="ri-arrow-down-s-line shrink-0 text-muted-foreground" aria-hidden="true" />
                    </button>
                </PopoverTrigger>
                <PopoverContent data-asset-popup="" align="end" sideOffset={8} aria-label={$ui('Date Range Filter')}
                    className="w-80 max-w-[calc(100vw-24px)] space-y-4 rounded-lg p-4">
                    <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
                        <h3 className="text-sm font-semibold">{$ui(custom ? 'Custom Range' : 'Purchase Date')}</h3>
                        <button type="button" onClick={() => selectRange(ALL_ASSET_DATES)}
                            className="text-xs font-medium text-primary hover:underline">{$ui('Reset')}</button>
                    </div>
                    {!custom ? (
                        <div className="space-y-1">
                            {assetDateRanges().map((range) => (
                                <button key={range} type="button" aria-pressed={dateRangeLabel === range}
                                    onClick={() => selectRange(range)}
                                    className={`flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 ${dateRangeLabel === range ? 'bg-primary/5 font-medium text-primary' : 'text-foreground'}`}>
                                    <span>{$ui(range)}</span>
                                    {dateRangeLabel === range && <i className="ri-check-line shrink-0" aria-hidden="true" />}
                                </button>
                            ))}
                            <div className="!my-2 border-t border-border" />
                            <button type="button" onClick={() => setCustom(true)}
                                className="flex min-h-10 w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-primary hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30">
                                <span>{$ui('Custom Range')}</span>
                                <i className="ri-arrow-right-s-line" aria-hidden="true" />
                            </button>
                            {active && !assetDateRanges().includes(dateRangeLabel) && (
                                <p className="px-3 pb-1 text-xs text-muted-foreground">{dateRangeLabel}</p>
                            )}
                        </div>
                    ) : (
                        <>
                            <div className="space-y-3">
                                <div className="space-y-1.5">
                                    <label htmlFor={`${id}-from`} className="block text-xs font-medium text-muted-foreground">{$ui('From Date')}</label>
                                    <DatePickerDMY prefillTodayOnFocus={false} id={`${id}-from`} value={from} max={to || undefined}
                                        onChange={(dateValue) => setFrom(dateValue)}
                                        className="h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 pr-9" />
                                </div>
                                <div className="space-y-1.5">
                                    <label htmlFor={`${id}-to`} className="block text-xs font-medium text-muted-foreground">{$ui('To Date')}</label>
                                    <DatePickerDMY prefillTodayOnFocus={false} id={`${id}-to`} value={to} min={from || undefined}
                                        onChange={(dateValue) => setTo(dateValue)}
                                        className="h-10 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 pr-9" />
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
                                <button type="button" onClick={() => setCustom(false)} className="text-xs font-medium text-muted-foreground hover:text-foreground">{$ui('Back')}</button>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-input px-3 py-2 text-xs font-medium hover:bg-accent">{$ui('Cancel')}</button>
                                    <button type="button" disabled={!from || !to || from > to}
                                        onClick={() => selectRange(`${displayDate(from)} - ${displayDate(to)}`)}
                                        className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40">{$ui('Apply')}</button>
                                </div>
                            </div>
                        </>
                    )}
                </PopoverContent>
            </Popover>
        </div>
    );
});
