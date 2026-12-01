import { useUiText } from "@/hooks/useUiText";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

interface AssetBulkActionMenuProps {
    selectedAssetIds?: string[];
    onSelectAll?: () => void;
    onClearSelection?: () => void;
    onBulkDelete?: () => void;
}

export function AssetBulkActionMenu({
    selectedAssetIds = [],
    onSelectAll,
    onClearSelection,
    onBulkDelete,
}: AssetBulkActionMenuProps) {
    const tx = useUiText();
    const count = selectedAssetIds.length;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button type="button" className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted">
                    {tx("Bulk Action")}
                    <i className="ri-arrow-down-s-line" aria-hidden="true" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent data-asset-popup="" align="end">
                {onSelectAll && <DropdownMenuItem onSelect={onSelectAll}>
                    <i className="ri-checkbox-multiple-line" aria-hidden="true" />
                    {tx("Select All")}
                </DropdownMenuItem>}
                {count > 0 && onClearSelection && <DropdownMenuItem onSelect={onClearSelection}>
                    <i className="ri-checkbox-blank-line" aria-hidden="true" />
                    {tx("Clear Selection (")}{count})
                </DropdownMenuItem>}
                {count > 0 && onBulkDelete && <DropdownMenuItem onSelect={onBulkDelete} className="text-destructive focus:text-destructive">
                    <i className="ri-delete-bin-line" aria-hidden="true" />
                    {tx("Delete Selected ({{value0}})", { value0: count })}
                </DropdownMenuItem>}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
