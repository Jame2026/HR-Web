import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { ASSET_STATUS_CONFIG } from "./constants";
import "./asset-ui.css";

interface AssignedAsset {
    id: string;
    name: string;
    asset_tag: string | null;
    type: string | null;
    category: string | null;
    serial_number: string | null;
    condition: string | null;
    status: string;
    site: string | null;
    branches?: { name: string } | null;
}

export default function EmployeeAssetsPage() {
    const $ui = useUiText();
    const { user } = useAuth();
    const [assets, setAssets] = useState<AssignedAsset[]>([]);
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
                const rows = await api.get<AssignedAsset[]>("/it/assets/mine");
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

    const query = search.trim().toLowerCase();
    const visible = assets.filter((asset) =>
        [asset.name, asset.asset_tag, asset.category, asset.type, asset.serial_number, asset.site].some((value) =>
            value?.toLowerCase().includes(query),
        ),
    );

    if (loading) return <PageLoadingSkeleton />;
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
            <div className="asset-search flex w-full max-w-sm items-center gap-2 rounded-md border border-input bg-white px-3">
                <i className="ri-search-line text-muted-foreground" aria-hidden="true" />
                <input
                    aria-label={$ui("Search assets")}
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={$ui("Search assets")}
                    className="min-w-0 flex-1 border-0 bg-transparent outline-none"
                />
            </div>
            <div className="asset-table-panel overflow-x-auto">
                <table className="w-full text-left text-sm">
                    <thead>
                        <tr className="border-b border-border">
                            {["Asset", "Tag #", "Category", "Serial Number", "Condition", "Status", "Location"].map(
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
                                <td className="px-4 font-medium">{asset.name}</td>
                                <td className="px-4">{asset.asset_tag || "—"}</td>
                                <td className="px-4">{asset.category || asset.type || "—"}</td>
                                <td className="px-4">{asset.serial_number || "—"}</td>
                                <td className="px-4">{asset.condition ? $ui(asset.condition) : "—"}</td>
                                <td className="px-4">
                                    {$ui(ASSET_STATUS_CONFIG[asset.status]?.label || asset.status)}
                                </td>
                                <td className="px-4">{asset.site || asset.branches?.name || "—"}</td>
                            </tr>
                        ))}
                        {visible.length === 0 && !failed && (
                            <tr>
                                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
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
