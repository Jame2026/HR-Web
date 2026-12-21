import { toast } from "@/components/Toast";
import { useUiText } from "@/hooks/useUiText";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";
import { useRef, useState } from "react";
import type { AssetExportFormat } from "../../exportUtils";

export function AssetExportMenu({ onExport, disabled }: {
    onExport?: (format: AssetExportFormat) => void | Promise<void>;
    disabled?: boolean;
}) {
    const tx = useUiText();
    const pending = useRef(false);
    const [exporting, setExporting] = useState(false);

    async function download(format: AssetExportFormat) {
        if (!onExport || pending.current) return;
        pending.current = true;
        setExporting(true);
        try {
            await onExport(format);
        } catch (error) {
            toast(tx("Error"), error instanceof Error ? error.message : tx("Export failed"), "error");
        } finally {
            pending.current = false;
            setExporting(false);
        }
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <button type="button" disabled={disabled || !onExport || exporting} aria-busy={exporting}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-3 text-xs font-medium hover:bg-muted disabled:opacity-50">
                    <i className={exporting ? "ri-loader-4-line animate-spin" : "ri-download-2-line"} aria-hidden="true" />
                    {tx("Export")}
                    <i className="ri-arrow-down-s-line" aria-hidden="true" />
                </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent data-asset-popup="" align="end">
                <DropdownMenuLabel>{tx("Export Data")}</DropdownMenuLabel>
                <DropdownMenuItem onSelect={() => void download("pdf")}>
                    <i className="ri-file-pdf-2-line text-rose-500" aria-hidden="true" />
                    {tx("Export as PDF")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void download("excel")}>
                    <i className="ri-file-excel-line text-emerald-700" aria-hidden="true" />
                    {tx("Export as Excel")}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void download("json")}>
                    <i className="ri-code-s-slash-line text-amber-600" aria-hidden="true" />
                    {tx("Export as JSON")}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
