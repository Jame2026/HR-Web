import type { AssetNavigationAction } from "../assetNavigationItems";
import { useState, useMemo, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import type { ITAsset, ITTicket, ITTabType } from "../types";
import { ALL_ASSET_DATES, filterInventory } from "../inventoryFilters";

const IT_TABS: readonly ITTabType[] = [
    "categories",
    "assets",
    "assignments",
    "movement",
    "history",
    "report",
    "requests",
    "settings",
    "tickets",
    "stationery",
    "security",
];

export function useITFilters(
    assets: ITAsset[],
    tickets: ITTicket[],
    setSelectedTicket: (ticket: ITTicket | null) => void,
) {
    const [searchParams, setSearchParams] = useSearchParams();
    const requestedTab = searchParams.get("tab");
    const requestedAction = searchParams.get("action");
    const tab =
        IT_TABS.find((value) => value === requestedTab) ??
        (searchParams.get("view") === "approvals"
            ? "requests"
            : searchParams.has("highlight")
              ? "tickets"
              : "assets");
    const setTab = useCallback(
        (nextTab: ITTabType, action?: AssetNavigationAction) => {
            setSearchParams((current) => {
                const next = new URLSearchParams(current);
                next.set("tab", nextTab);
                if (action) next.set("action", action);
                else if (nextTab === "assets") next.set("action", "register");
                else next.delete("action");
                next.delete("from");
                next.delete("detail");
                next.delete("form");
                next.delete("assetId");
                next.delete("assetIds");
                next.delete("record");
                next.delete("section");
                for (const key of ["from", "to", "location", "category", "department"]) next.delete(key);
                return next;
            });
        },
        [setSearchParams],
    );

    // Include the default tab in shared links and normalize unsupported tab values.
    useEffect(() => {
        const defaultToRegister = tab === "assets" && requestedAction !== "register" &&
            requestedAction !== "purchase" && requestedAction !== "repair";
        if (requestedTab === tab && !defaultToRegister) return;
        setSearchParams(
            (current) => {
                const next = new URLSearchParams(current);
                next.set("tab", tab);
                if (defaultToRegister) next.set("action", "register");
                return next;
            },
            { replace: true },
        );
    }, [requestedAction, requestedTab, tab, setSearchParams]);

    // Asset Filters & View Mode
    const [assetSearch, setAssetSearch] = useState("");
    const [assetTypeFilter, setAssetTypeFilter] = useState("all");
    const [assetStatusFilter, setAssetStatusFilter] = useState("all");
    const [assetConditionFilter, setAssetConditionFilter] = useState("all");
    const [dateRangeLabel, setDateRangeLabel] = useState(ALL_ASSET_DATES);
    const [assetBranchFilter, setAssetBranchFilter] = useState("all");
    const [assetViewMode, setAssetViewMode] = useState<"table" | "cards">("table");

    // Ticket Filters
    const [ticketSearch, setTicketSearch] = useState("");
    const [ticketStatusFilter, setTicketStatusFilter] = useState("all");
    const [ticketPriorityFilter, setTicketPriorityFilter] = useState("all");
    const [ticketCategoryFilter, setTicketCategoryFilter] = useState("all");

    const highlightId = searchParams.get("highlight");

    // Notification Deep-Linking
    useEffect(() => {
        if (!highlightId || tickets.length === 0) return;
        const match = tickets.find((t) => t.id === highlightId);
        if (!match) return;
        setTicketStatusFilter("all");
        setSelectedTicket(match);
        const t = setTimeout(() => {
            const el = document.getElementById(`it-ticket-${highlightId}`);
            el?.scrollIntoView({ behavior: "smooth", block: "center" });
            el?.focus({ preventScroll: true });
        }, 100);
        return () => clearTimeout(t);
    }, [highlightId, tickets, setSelectedTicket]);

    // Aggregate Metrics
    const activeAssets = useMemo(() => assets.filter((a) => a.status === "active").length, [assets]);
    const inInventory = useMemo(() => assets.filter((a) => a.status === "inventory").length, [assets]);
    const inMaintenance = useMemo(() => assets.filter((a) => a.status === "maintenance").length, [assets]);
    const openTickets = useMemo(() => tickets.filter((t) => t.status === "open").length, [tickets]);
    const inProgressTickets = useMemo(() => tickets.filter((t) => t.status === "in_progress").length, [tickets]);
    const criticalTickets = useMemo(
        () =>
            tickets.filter(
                (t) =>
                    (t.priority === "critical" || t.priority === "high") &&
                    t.status !== "closed" &&
                    t.status !== "resolved",
            ).length,
        [tickets],
    );
    const resolvedCount = useMemo(
        () => tickets.filter((t) => t.status === "resolved" || t.status === "closed").length,
        [tickets],
    );

    // Filtered Assets
    const filteredAssets = useMemo(
        () =>
            filterInventory(assets, {
                search: assetSearch,
                type: assetTypeFilter,
                status: assetStatusFilter,
                condition: assetConditionFilter,
                branch: assetBranchFilter,
                range: dateRangeLabel,
            }),
        [
            assets,
            assetSearch,
            assetTypeFilter,
            assetStatusFilter,
            assetConditionFilter,
            assetBranchFilter,
            dateRangeLabel,
        ],
    );

    // Filtered Tickets
    const filteredTickets = useMemo(() => {
        return tickets.filter((t) => {
            if (ticketStatusFilter !== "all" && t.status !== ticketStatusFilter) return false;
            if (ticketPriorityFilter !== "all" && t.priority !== ticketPriorityFilter) return false;
            if (ticketCategoryFilter !== "all" && t.category !== ticketCategoryFilter) return false;
            if (ticketSearch.trim()) {
                const q = ticketSearch.toLowerCase().trim();
                const title = (t.title || "").toLowerCase();
                const req = (t.requester_name || "").toLowerCase();
                const cat = (t.category || "").toLowerCase();
                const desc = (t.description || "").toLowerCase();
                const id = (t.id || "").toLowerCase();
                if (
                    !title.includes(q) &&
                    !req.includes(q) &&
                    !cat.includes(q) &&
                    !desc.includes(q) &&
                    !id.includes(q)
                ) {
                    return false;
                }
            }
            return true;
        });
    }, [tickets, ticketStatusFilter, ticketPriorityFilter, ticketCategoryFilter, ticketSearch]);

    return {
        tab,
        setTab,
        assetSearch,
        setAssetSearch,
        assetTypeFilter,
        setAssetTypeFilter,
        assetStatusFilter,
        setAssetStatusFilter,
        assetConditionFilter,
        setAssetConditionFilter,
        dateRangeLabel,
        setDateRangeLabel,
        assetBranchFilter,
        setAssetBranchFilter,
        assetViewMode,
        setAssetViewMode,
        ticketSearch,
        setTicketSearch,
        ticketStatusFilter,
        setTicketStatusFilter,
        ticketPriorityFilter,
        setTicketPriorityFilter,
        ticketCategoryFilter,
        setTicketCategoryFilter,
        activeAssets,
        inInventory,
        inMaintenance,
        openTickets,
        inProgressTickets,
        criticalTickets,
        resolvedCount,
        filteredAssets,
        filteredTickets,
    };
}
