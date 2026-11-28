import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";

interface AssetExportMenuProps {
    onExport?: (format: "excel" | "json") => void;
}

export const AssetExportMenu = memo(function AssetExportMenu({ onExport }: AssetExportMenuProps) {
    const $ui = useAppUiText();
    const [showExportMenu, setShowExportMenu] = useState(false);
    const exportRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
                setShowExportMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={exportRef}>
            <button
                type="button"
                onClick={() => setShowExportMenu((prev) => !prev)}
                title={$ui("Export Assets")}
                className="w-7 h-7 rounded-sm border border-primary/30 bg-white hover:bg-primary/5 text-primary flex items-center justify-center transition-all shadow-none cursor-pointer"
            >
                <i className="ri-download-2-line" aria-hidden="true" />
                {$ui("Export")}
                <i className="ri-arrow-down-s-line" aria-hidden="true" />
            </button>

            {showExportMenu && (
                <div className="absolute right-0 mt-1.5 w-44 bg-white rounded-lg shadow-md border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                    <div className="px-3 py-1 font-medium text-muted-foreground text-[10px] uppercase tracking-wider">
                        {$ui("Export Data")}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            onExport?.("excel");
                            setShowExportMenu(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-foreground hover:bg-accent flex items-center gap-2"
                    >
                        <i className="ri-file-excel-line text-emerald-700" />
                        {$ui("Export as Excel")}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onExport?.("json");
                            setShowExportMenu(false);
                        }}
                        className="w-full px-3 py-1.5 text-left text-foreground hover:bg-accent flex items-center gap-2"
                    >
                        <i className="ri-code-s-slash-line text-amber-600" />
                        {$ui("Export as JSON")}
                    </button>
                </div>
            )}
        </div>
    );
});
