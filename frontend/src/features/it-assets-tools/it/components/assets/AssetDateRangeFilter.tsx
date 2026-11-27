import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";
import { ALL_ASSET_DATES, assetDateRanges } from "../../inventoryFilters";

interface AssetDateRangeFilterProps {
    dateRangeLabel?: string;
    setDateRangeLabel?: (label: string) => void;
}

export const AssetDateRangeFilter = memo(function AssetDateRangeFilter({
    dateRangeLabel = ALL_ASSET_DATES,
    setDateRangeLabel,
}: AssetDateRangeFilterProps) {
    const $ui = useAppUiText();
    const [showDateMenu, setShowDateMenu] = useState(false);
    const dateRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dateRef.current && !dateRef.current.contains(e.target as Node)) {
                setShowDateMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dateRef}>
            <button
                type="button"
                onClick={() => setShowDateMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer h-7"
            >
                <i className="ri-calendar-line text-xs" />
                <span>{$ui("Purchase Date")}:</span>
                <span>{$ui(dateRangeLabel)}</span>
                <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showDateMenu && (
                <div className="absolute right-0 mt-1.5 w-56 bg-white rounded-lg shadow-md border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                    <div className="px-3 py-1 font-medium text-muted-foreground text-[10px] uppercase tracking-wider">
                        {$ui("Filter by Year / Range")}
                    </div>
                    {assetDateRanges().map((range) => (
                        <button
                            key={range}
                            type="button"
                            onClick={() => {
                                setDateRangeLabel?.(range);
                                setShowDateMenu(false);
                            }}
                            className={`w-full px-3.5 py-2 text-left flex items-center justify-between font-medium ${
                                dateRangeLabel === range
                                    ? "bg-muted text-primary font-medium"
                                    : "text-foreground hover:bg-accent"
                            }`}
                        >
                            <span>{range}</span>
                            {dateRangeLabel === range && <i className="ri-check-line text-primary" />}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
});
