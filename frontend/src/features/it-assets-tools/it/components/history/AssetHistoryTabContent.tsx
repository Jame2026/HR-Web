import { formatAssetDateTime, formatExportDate } from "../../assetDates";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { useAssetRowSelection } from "../../hooks/useAssetRowSelection";
import { useAssetDetail } from "../../hooks/useAssetDetail";
import { useUiText } from "@/hooks/useUiText";
import { useState, useMemo, useEffect } from "react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import type { AssetHistoryEvent, Employee, ITAsset } from "../../types";
import type { AssetCategoryCardConfig } from "../../constants";
import { exportAssetRows, type AssetExportFormat } from "../../exportUtils";
import { formatRecordDate } from "../assignments/assignmentRecords";
import { AssetHistoryToolbar } from "./AssetHistoryToolbar";
import { AssetHistoryDetail } from "./AssetHistoryDetail";
import {
    buildAssetHistoryRows,
    EMPTY_HISTORY_FILTERS,
    historyActionLabel,
    type HistorySearchField,
} from "./assetHistoryRows";

interface AssetHistoryTabContentProps {
    history: AssetHistoryEvent[];
    assets: ITAsset[];
    employees?: Employee[];
    categories: AssetCategoryCardConfig[];
}
type SortField = "date" | "category" | "name" | "condition" | "remark";
const COLUMNS: [SortField, string][] = [
    ["date", "History Date"],
    ["category", "Category"],
    ["name", "Asset Model"],
    ["condition", "Condition"],
    ["remark", "Remark"],
];

export function AssetHistoryTabContent({ history, assets, categories, employees = [] }: AssetHistoryTabContentProps) {
    const $ui = useUiText();
    const rows = useMemo(() => buildAssetHistoryRows(history, assets, categories, employees), [history, assets, categories, employees]);
    const [searchField, setSearchField] = useState<HistorySearchField>("name");
    const [searchInput, setSearchInput] = useState("");
    const [search, setSearch] = useState("");
    const [filters, setFilters] = useState(EMPTY_HISTORY_FILTERS);
    const [sort, setSort] = useState<{ field: SortField; asc: boolean }>({ field: "date", asc: false });
    const { id: detailId, open: openDetail, close: closeDetail } = useAssetDetail("history");
    const detail = rows.find((row) => row.id === detailId);
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    useEffect(() => {
        setPage(1);
    }, [search, searchField, filters, sort, pageSize]);
    const query = search.trim().toLowerCase();
    const filtered = rows
        .filter(
            (row) =>
                (!query || row[searchField].toLowerCase().includes(query)) &&
                (!filters.from || row.date >= filters.from) &&
                (!filters.to || row.date <= filters.to) &&
                (["action", "category", "condition", "site"] as const).every(
                    (key) => filters[key] === "all" || row[key] === filters[key],
                ),
        )
        .sort((a, b) => {
            const primary = a[sort.field].localeCompare(b[sort.field], undefined, {
                numeric: true,
                sensitivity: "base",
            });
            return (
                (sort.asc ? primary : -primary) || b.timestamp.localeCompare(a.timestamp) || b.id.localeCompare(a.id)
            );
        });
    const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
    const currentPage = Math.min(page, pageCount);
    const offset = (currentPage - 1) * pageSize;
    const pageRows = filtered.slice(offset, offset + pageSize);
    const selection = useAssetRowSelection(filtered);
    const exportRows = (format: AssetExportFormat) =>
        exportAssetRows(
            selection.exportRows.map((row) => ({
                history_date: formatExportDate(row.date),
                effective_date: formatExportDate(row.effectiveDate),
                recorded_at: formatAssetDateTime(row.timestamp),
                activity: row.action,
                category: row.category,
                category_type: row.categoryType,
                name: row.name,
                tag: row.tag,
                serial_number: row.serialNumber,
                condition: row.condition,
                site: row.site,
                remark: row.remark,
                performed_by: row.actor,
            })),
            "asset_history",
            format,
        );
    if (detail) return <AssetHistoryDetail row={detail} asset={assets.find((asset) => asset.id === detail.assetId)} onClose={closeDetail} />;

    return (
        <div className="min-w-0 w-full space-y-4">
            <h1 className="text-xl font-medium">{$ui("Asset History")}</h1>
            <div className="relative min-w-0 w-full overflow-hidden rounded-lg border border-border bg-white p-4 space-y-4">
                <AssetHistoryToolbar
                    categoryNames={categories.map(category => category.name)}
                    searchField={searchField}
                    onSearchField={setSearchField}
                    searchInput={searchInput}
                    onSearchInput={(value) => {
                        setSearchInput(value);
                        setSearch(value);
                    }}
                    onSearch={() => setSearch(searchInput)}
                    filters={filters}
                    onFilters={(patch) => setFilters((current) => ({ ...current, ...patch }))}
                    onClearFilters={() => setFilters(EMPTY_HISTORY_FILTERS)}
                    rows={rows}
                    canExport={filtered.length > 0}
                    onExport={exportRows}
                    selectedIds={selection.ids}
                    onSelectAll={selection.selectAll}
                    onClearSelection={selection.clear}
                />
                <div className="relative min-w-0 max-w-full overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead>
                            <tr className="border-b border-border text-muted-foreground">
                                <th scope="col" className="w-10 px-3">
                                    <Checkbox checked={selection.checked} disabled={!filtered.length}
                                        onCheckedChange={selection.toggleAll} aria-label={$ui("Select all")} />
                                </th>
                                <th className="w-12 px-3 py-3 font-medium">{$ui("No.")}</th>
                                {COLUMNS.map(([field, label]) => (
                                    <th
                                        key={field}
                                        className="px-3 py-3 font-medium"
                                        aria-sort={
                                            sort.field === field ? (sort.asc ? "ascending" : "descending") : "none"
                                        }
                                    >
                                        <button
                                            type="button"
                                            className="inline-flex items-center gap-2 whitespace-nowrap hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                            onClick={() =>
                                                setSort((current) => ({
                                                    field,
                                                    asc: current.field === field ? !current.asc : true,
                                                }))
                                            }
                                        >
                                            {$ui(label)}
                                            <i className="ri-arrow-up-down-line" aria-hidden="true" />
                                        </button>
                                    </th>
                                ))}
                                <th className="relative w-14 px-3 py-3">
                                    <span className="sr-only">{$ui("Actions")}</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {pageRows.map((row, index) => (
                                <tr key={row.id} className="border-b border-border last:border-b-0 hover:bg-accent/40">
                                    <td className="px-3">
                                        <Checkbox checked={selection.ids.includes(row.id)}
                                            onCheckedChange={() => selection.toggle(row.id)}
                                            aria-label={$ui("Select {{value0}}", { value0: row.name })} />
                                    </td>
                                    <td className="px-3 py-3">{offset + index + 1}</td>
                                    <td className="min-w-40 px-3 py-3">
                                        <p className="whitespace-nowrap">{formatRecordDate(row.date)}</p>
                                        <span
                                            className={`mt-1 inline-flex rounded px-2 py-0.5 text-[11px] ${row.action === "Returned" ? "bg-emerald-50 text-emerald-700" : row.action === "Assigned" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                                        >
                                            {$ui(historyActionLabel(row.action))}
                                        </span>
                                    </td>
                                    <td className="min-w-48 max-w-sm px-3 py-3">
                                        <p className="break-words">{row.category || "—"}</p>
                                        {row.categoryType && (
                                            <p className="mt-1 text-xs text-muted-foreground">{row.categoryType}</p>
                                        )}
                                    </td>
                                    <td className="min-w-48 max-w-sm px-3 py-3">
                                        <button
                                            type="button"
                                            onClick={() => openDetail(row.id)}
                                            className="text-left font-medium hover:text-primary"
                                        >
                                            {row.name || "—"}
                                        </button>
                                    </td>
                                    <td className="px-3 py-3">
                                        <span className="inline-flex whitespace-nowrap rounded border border-border bg-muted px-2 py-0.5 text-[11px]">
                                            {row.condition || "—"}
                                        </span>
                                        {row.site && <p className="mt-1 text-xs text-muted-foreground">{row.site}</p>}
                                    </td>
                                    <td className="max-w-xs px-3 py-3">
                                        <p className="max-w-64 truncate" title={row.remark}>
                                            {row.remark || "—"}
                                        </p>
                                    </td>
                                    <td className="px-3 py-3 text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <button
                                                    type="button"
                                                    aria-label={`${$ui("History actions")}: ${row.name || $ui("Asset")} · ${formatRecordDate(row.date)} · ${$ui(historyActionLabel(row.action))}`}
                                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                >
                                                    <i className="ri-more-2-fill text-lg" aria-hidden="true" />
                                                </button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent data-asset-popup="" align="end">
                                                <DropdownMenuItem onSelect={() => openDetail(row.id)}>
                                                    <i className="ri-eye-line" aria-hidden="true" />
                                                    {$ui("View")}
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </td>
                                </tr>
                            ))}
                            {!filtered.length && (
                                <tr>
                                    <td colSpan={8} className="px-3 py-8 text-center text-muted-foreground">
                                        {$ui("No records found")}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
                    <p className="text-muted-foreground">
                        {filtered.length ? offset + 1 : 0}–{Math.min(offset + pageSize, filtered.length)} /{" "}
                        {filtered.length}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                        <label htmlFor="asset-history-page-size" className="text-muted-foreground">
                            {$ui("Rows per page")}
                        </label>
                        <select
                            id="asset-history-page-size"
                            value={pageSize}
                            onChange={(event) => setPageSize(Number(event.target.value))}
                            className="h-9 w-20 rounded-lg border border-input bg-white px-2 text-sm"
                        >
                            {[10, 25, 50, 100].map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            aria-label={$ui("Previous")}
                            disabled={currentPage === 1}
                            onClick={() => setPage(currentPage - 1)}
                            className="h-9 w-9 rounded-lg border border-input disabled:opacity-40"
                        >
                            <i className="ri-arrow-left-s-line" aria-hidden="true" />
                        </button>
                        <span className="tabular-nums">
                            {currentPage} / {pageCount}
                        </span>
                        <button
                            type="button"
                            aria-label={$ui("Next")}
                            disabled={currentPage === pageCount}
                            onClick={() => setPage(currentPage + 1)}
                            className="h-9 w-9 rounded-lg border border-input disabled:opacity-40"
                        >
                            <i className="ri-arrow-right-s-line" aria-hidden="true" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
