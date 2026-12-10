import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState } from "react";
import { todayYMD } from "@/lib/date";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/components/ui/popover";
import type { DatePreset } from "@/features/attendance-scheduling/attendance-logs/types";
import {
    computeDateRangeBounds,
    formatYMDToDMY,
    shiftDateBounds,
} from "@/features/attendance-scheduling/attendance-logs/hooks/attendanceDateRangeUtils";
import { ALL_ASSET_DATES, assetDateRangeBounds } from "../../inventoryFilters";
import { formatAssetDate } from "../../assetDates";

interface AssetDateRangeFilterProps {
    dateRangeLabel?: string;
    setDateRangeLabel?: (label: string) => void;
    /** Which date is filtered, shown in the button's tooltip (default "Purchase Date"). */
    fieldLabel?: string;
}

const PRESET_OPTIONS: { id: DatePreset; label: string }[] = [
    { id: "all", label: "All time" },
    { id: "today", label: "Today" },
    { id: "last_week", label: "Last week" },
    { id: "this_week", label: "This week" },
    { id: "last_month", label: "Last month" },
    { id: "this_month", label: "This month" },
    { id: "custom_range", label: "Custom" },
];

/** Label format understood by assetDateRangeBounds: "DD/MM/YYYY - DD/MM/YYYY". */
const toRangeLabel = (from: string, to: string) => `${formatYMDToDMY(from)} - ${formatYMDToDMY(to)}`;

export const AssetDateRangeFilter = memo(function AssetDateRangeFilter({
    dateRangeLabel = ALL_ASSET_DATES,
    setDateRangeLabel,
    fieldLabel = "Purchase Date",
}: AssetDateRangeFilterProps) {
    const $ui = useAppUiText();
    const today = todayYMD();
    const [isOpen, setIsOpen] = useState(false);
    const [isPresetOpen, setIsPresetOpen] = useState(false);
    const [draftPreset, setDraftPreset] = useState<DatePreset>("all");
    const [draftFrom, setDraftFrom] = useState("");
    const [draftTo, setDraftTo] = useState("");

    const { from: dateFrom, to: dateTo } = assetDateRangeBounds(dateRangeLabel);
    const isActive = Boolean(dateFrom && dateTo);
    const disabled = !setDateRangeLabel;

    const displayDateStr = isActive
        ? dateFrom === dateTo
            ? formatAssetDate(dateFrom)
            : `${formatAssetDate(dateFrom)} - ${formatAssetDate(dateTo)}`
        : $ui("All Dates");

    const applyRange = (from: string, to: string) => {
        setDateRangeLabel?.(from && to ? toRangeLabel(from, to) : ALL_ASSET_DATES);
    };

    const handleShift = (direction: "prev" | "next") => {
        const bounds = isActive ? { start: dateFrom, end: dateTo } : { start: today, end: today };
        const next = shiftDateBounds(bounds, direction);
        applyRange(next.start, next.end);
    };

    const handleOpenChange = (next: boolean) => {
        if (next) {
            setDraftPreset(isActive ? "custom_range" : "all");
            setDraftFrom(dateFrom || today);
            setDraftTo(dateTo || today);
            setIsPresetOpen(false);
        }
        setIsOpen(next);
    };

    const selectPreset = (preset: DatePreset) => {
        setDraftPreset(preset);
        setIsPresetOpen(false);
        if (preset === "all") return;
        const bounds = computeDateRangeBounds(preset, today, undefined, draftFrom, draftTo);
        if (bounds) {
            setDraftFrom(bounds.start);
            setDraftTo(bounds.end);
        }
    };

    const handleApply = () => {
        if (draftPreset === "all") {
            applyRange("", "");
        } else if (draftPreset === "custom_range") {
            let from = draftFrom;
            let to = draftTo;
            if (from && to && from > to) [from, to] = [to, from];
            applyRange(from, to);
        } else {
            const bounds = computeDateRangeBounds(draftPreset, today, undefined, draftFrom, draftTo);
            if (bounds) applyRange(bounds.start, bounds.end);
        }
        setIsOpen(false);
    };

    const currentLabel = PRESET_OPTIONS.find((opt) => opt.id === draftPreset)?.label || "Custom";

    const highlighted = isActive || isOpen;
    const groupClassName = highlighted ? "border-primary" : "border-input hover:border-ring/40";
    const labelClassName = highlighted
        ? "bg-primary text-primary-foreground"
        : "bg-card text-foreground hover:bg-accent";
    const arrowClassName = highlighted
        ? "text-primary-foreground hover:bg-white/10"
        : "text-muted-foreground hover:bg-accent hover:text-foreground";

    return (
        <Popover open={isOpen} onOpenChange={handleOpenChange}>
            <div className="relative inline-flex min-w-0 max-w-full items-center">
                <div className={`flex h-10 items-center overflow-hidden rounded-lg border shadow-sm transition-colors ${groupClassName} ${disabled ? "pointer-events-none opacity-50" : ""}`}>
                    <button
                        type="button"
                        onClick={() => handleShift("prev")}
                        title={$ui("Previous period")}
                        aria-label={$ui("Previous period")}
                        className={`flex h-full w-8 items-center justify-center border-r transition-colors cursor-pointer ${arrowClassName}`}
                    >
                        <AppIcon className="ri-arrow-left-s-line size-4" />
                    </button>

                    <PopoverTrigger asChild>
                        <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={isOpen}
                            title={`${$ui(fieldLabel)}: ${displayDateStr}`}
                            className={`flex h-full items-center gap-1.5 px-3 transition-colors cursor-pointer select-none text-xs font-medium ${labelClassName}`}
                        >
                            <AppIcon className="ri-calendar-line size-4" />
                            <span className="tabular-nums text-[11px] whitespace-nowrap">{displayDateStr}</span>
                        </button>
                    </PopoverTrigger>

                    <button
                        type="button"
                        onClick={() => handleShift("next")}
                        title={$ui("Next period")}
                        aria-label={$ui("Next period")}
                        className={`flex h-full w-8 items-center justify-center border-l transition-colors cursor-pointer ${arrowClassName}`}
                    >
                        <AppIcon className="ri-arrow-right-s-line size-4" />
                    </button>
                </div>

                <PopoverContent align="end" sideOffset={8} className="w-[340px] max-w-[calc(100vw-24px)] rounded-[8px] p-4 sm:w-[380px]">
                    <div className="pb-2.5 border-b border-border">
                        <h4 className="text-[11px] font-bold text-primary uppercase tracking-wider">{$ui("Date Range")}</h4>
                    </div>

                    <div className="py-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-3 relative">
                            <label className="text-xs font-semibold text-foreground">{$ui("Period Frequency")}</label>

                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setIsPresetOpen((prev) => !prev)}
                                    aria-expanded={isPresetOpen}
                                    className="bg-primary hover:bg-primary/90 text-primary-foreground px-3 py-1.5 rounded-[8px] text-xs font-medium flex items-center justify-between gap-2 min-w-[110px] cursor-pointer shadow-xs transition-colors"
                                >
                                    <span>{$ui(currentLabel)}</span>
                                    <AppIcon className={`ri-arrow-down-s-fill text-xs transition-transform ${isPresetOpen ? "rotate-180" : ""}`} />
                                </button>

                                {isPresetOpen && (
                                    <div className="absolute right-0 top-full mt-1 w-36 bg-popover border border-border rounded-[8px] shadow-xl py-1 z-50 animate-in fade-in duration-100">
                                        {PRESET_OPTIONS.map((opt) => (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() => selectPreset(opt.id)}
                                                className={`w-full text-left px-3 py-1.5 text-xs transition-colors cursor-pointer ${
                                                    draftPreset === opt.id
                                                        ? "bg-primary/10 text-primary font-semibold"
                                                        : "text-foreground hover:bg-accent"
                                                }`}
                                            >
                                                {$ui(opt.label)}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        {draftPreset === "custom_range" && (
                            <div className="pt-2 border-t border-border space-y-2">
                                <p className="text-[11px] font-medium text-muted-foreground">{$ui("Select Custom Dates")}</p>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">{$ui("From")}</label>
                                        <DatePickerDMY
                                            prefillTodayOnFocus={false}
                                            value={draftFrom}
                                            max={draftTo || undefined}
                                            onChange={(dateValue) => setDraftFrom(dateValue)}
                                            className="w-full px-2.5 py-1.5 pr-8 bg-muted border border-border rounded-[8px] text-xs text-foreground focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] uppercase font-bold text-muted-foreground block mb-1">{$ui("To")}</label>
                                        <DatePickerDMY
                                            prefillTodayOnFocus={false}
                                            value={draftTo}
                                            min={draftFrom || undefined}
                                            onChange={(dateValue) => setDraftTo(dateValue)}
                                            className="w-full px-2.5 py-1.5 pr-8 bg-muted border border-border rounded-[8px] text-xs text-foreground focus:outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={handleApply}
                            className="px-3.5 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                        >
                            <i className="ri-checkbox-circle-line text-sm" />
                            <span>{$ui("Done")}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsOpen(false)}
                            className="px-3 py-1.5 bg-card hover:bg-accent border border-input text-foreground rounded-[8px] text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                            <i className="ri-close-line text-sm" />
                            <span>{$ui("Discard")}</span>
                        </button>
                    </div>
                </PopoverContent>
            </div>
        </Popover>
    );
});
