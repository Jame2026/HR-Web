import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo, useState, useRef, useEffect } from "react";

interface AssetBulkActionMenuProps {
    selectedAssetIds?: string[];
    onSelectAll?: () => void;
    onClearSelection?: () => void;
    onBulkDelete?: () => void;
}

export const AssetBulkActionMenu = memo(function AssetBulkActionMenu({
    selectedAssetIds = [],
    onSelectAll,
    onClearSelection,
    onBulkDelete,
}: AssetBulkActionMenuProps) {
    const $ui = useAppUiText();
    const [showBulkMenu, setShowBulkMenu] = useState(false);
    const bulkRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (bulkRef.current && !bulkRef.current.contains(e.target as Node)) {
                setShowBulkMenu(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={bulkRef}>
            <button
                type="button"
                onClick={() => setShowBulkMenu((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer h-7"
            >
                <span>{$ui("Bulk Action")}</span>
                <i className="ri-arrow-down-s-line text-xs" />
            </button>

            {showBulkMenu && (
                <div className="absolute right-0 mt-1.5 w-48 bg-white rounded-lg shadow-md border border-border py-1.5 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                    <button
                        type="button"
                        onClick={() => {
                            onSelectAll?.();
                            setShowBulkMenu(false);
                        }}
                        className="w-full px-3.5 py-2 text-left text-foreground hover:bg-accent flex items-center gap-2 font-medium"
                    >
                        <i className="ri-checkbox-multiple-line text-muted-foreground" />
                        {$ui("Select All")}
                    </button>
                    {selectedAssetIds.length > 0 && (
                        <>
                            <button
                                type="button"
                                onClick={() => {
                                    onClearSelection?.();
                                    setShowBulkMenu(false);
                                }}
                                className="w-full px-3.5 py-2 text-left text-foreground hover:bg-accent flex items-center gap-2 font-medium"
                            >
                                <i className="ri-checkbox-blank-line text-muted-foreground" />
                                {$ui("Clear Selection (")}
                                {selectedAssetIds.length})
                            </button>
                            {onBulkDelete && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onBulkDelete?.();
                                        setShowBulkMenu(false);
                                    }}
                                    className="w-full px-3.5 py-2 text-left text-rose-600 hover:bg-rose-50 flex items-center gap-2 font-medium"
                                >
                                    <i className="ri-delete-bin-line text-rose-500" />
                                    {$ui("Delete Selected (")}
                                    {selectedAssetIds.length})
                                </button>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
    );
});
