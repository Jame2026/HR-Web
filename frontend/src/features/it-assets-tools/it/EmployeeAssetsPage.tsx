import { AssetExportMenu } from "./components/assets/AssetExportMenu";
import { exportAssetRows } from "./exportUtils";
import { useAssetDetail } from "./hooks/useAssetDetail";
import { AssetSearchClear } from "./components/shared/AssetSearchClear";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { ASSET_STATUS_CONFIG } from "./constants";
import { AssetDetails, type AssetDetailsRecord } from "./components/assets/AssetDetails";
import { formatAssetDate } from "./assetDates";
import "./asset-ui.css";

export default function EmployeeAssetsPage() {
    const $ui = useUiText();
    const { user } = useAuth();
    const [assets, setAssets] = useState<AssetDetailsRecord[]>([]);
    const { id: selectedId, open: openDetail, close: closeDetail } = useAssetDetail("asset");
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let cancelled = false;
        let request = 0;
        setAssets([]);
        setLoading(true);
        const load = async () => {
            const current = ++request;
            try {
                const rows = await api.get<AssetDetailsRecord[]>("/it/assets/mine");
                if (cancelled || current !== request) return;
                setAssets(rows);
                setFailed(false);
            } catch {
                if (!cancelled && current === request) setFailed(true);
            } finally {
                if (!cancelled && current === request) setLoading(false);
            }
        };
        void load();
        const timer = window.setInterval(() => void load(), 30_000);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
        };
    }, [user?.id, reload]);

    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const visible = assets.filter((asset) => {
        const values = [
            asset.branch_model?.trim() || asset.name, asset.asset_tag, asset.category, asset.type, asset.serial_number,
            asset.site, asset.branches?.name, asset.use_for, asset.description,
            asset.condition && $ui(asset.condition), $ui(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status),
        ].filter(Boolean).join(" ").toLowerCase();
        return terms.every((term) => values.includes(term));
    });

    const selectedAsset = assets.find((asset) => asset.id === selectedId);

    if (loading) return <PageLoadingSkeleton />;
    if (selectedAsset) return (
        <div data-asset-ui="" className="w-full px-4 pb-4 pt-2 sm:px-5 sm:pb-5 lg:px-6 lg:pb-6">
            <AssetDetails asset={selectedAsset} personal onClose={closeDetail} />
        </div>
    );
    return (
        <div data-asset-ui="" className="w-full space-y-5 p-4 sm:p-5 lg:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h1 className="font-medium text-foreground">{$ui("Assets")}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">{$ui("Assets assigned to you")}</p>
                </div>
                <span className="rounded-md border border-border bg-white px-3 py-1.5 text-sm text-muted-foreground">
                    {$ui("View only")}
                </span>
            </div>
            {failed && (
                <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-white p-4 text-sm"
                >
                    <span>{$ui("Unable to load your assets.")}</span>
                    <button
                        type="button"
                        onClick={() => setReload((value) => value + 1)}
                        className="asset-action border border-input bg-white"
                    >
                        {$ui("Retry")}
                    </button>
                </div>
            )}
            <div className="asset-search">
                <i className="ri-search-line self-center pl-3 text-muted-foreground" aria-hidden="true" />
                <input
                    aria-label={$ui("Search assets")}
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={$ui("Search by model, tag, or serial number")}
                    className="asset-search-input [&::-webkit-search-cancel-button]:appearance-none"
                />
                {search && <AssetSearchClear onClear={() => setSearch("")} />}
            </div>
            {terms.length > 0 && assets.length > 0 && !failed && (
                <p role="status" className="text-xs text-muted-foreground">
                    {$ui("{{count}} of {{total}} assets", { count: visible.length, total: assets.length })}
                </p>
            )}
            <AssetExportMenu disabled={!visible.length} onExport={(format) => exportAssetRows(
                visible.map((asset) => ({
                    "Asset Model": asset.branch_model?.trim() || asset.name,
                    "Asset Tag": asset.asset_tag,
                    Category: asset.category,
                    "Serial Number": asset.serial_number,
                    Condition: asset.condition,
                    Status: ASSET_STATUS_CONFIG[asset.status]?.label || asset.status,
                    Location: asset.site,
                    "Assigned On": asset.assignment?.assigned_at,
                    "Return Due": asset.assignment?.to_date,
                })), "assigned_assets", format,
            )} />
            <div className="asset-table-panel overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-border">
                            {["Asset Model", "Tag #", "Category", "Serial Number", "Condition", "Status", "Location", "Assigned On", "Return Due", "Actions"].map(
                                (label) => (
                                    <th key={label} scope="col" className="whitespace-nowrap px-4">
                                        {$ui(label)}
                                    </th>
                                ),
                            )}
                        </tr>
                    </thead>
                    <tbody>
                        {visible.map((asset) => (
                            <tr key={asset.id} className="border-b border-border">
                                <td className="px-4 font-medium">{asset.branch_model?.trim() || asset.name}</td>
                                <td className="px-4">{asset.asset_tag || "—"}</td>
                                <td className="px-4">{asset.category || asset.type || "—"}</td>
                                <td className="px-4">{asset.serial_number || "—"}</td>
                                <td className="px-4">{asset.condition ? $ui(asset.condition) : "—"}</td>
                                <td className="px-4">
                                    {$ui(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status)}
                                </td>
                                <td className="px-4">{asset.site || asset.branches?.name || "—"}</td>
                                <td className="whitespace-nowrap px-4">{formatAssetDate(asset.assignment?.assigned_at)}</td>
                                <td className="whitespace-nowrap px-4">
                                    {asset.assignment?.to_date_never ? $ui("No end date") : formatAssetDate(asset.assignment?.to_date)}
                                </td>
                                <td className="whitespace-nowrap px-4">
                                    <button type="button" onClick={() => openDetail(asset.id)}
                                        className="asset-action border border-input bg-white text-primary hover:bg-accent">
                                        <i className="ri-eye-line" aria-hidden="true" />
                                        {$ui("View Details")}
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {visible.length === 0 && !failed && (
                            <tr>
                                <td colSpan={10} className="px-4 py-8 text-center text-muted-foreground">
                                    {$ui(assets.length ? "No records found" : "No assigned assets")}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
