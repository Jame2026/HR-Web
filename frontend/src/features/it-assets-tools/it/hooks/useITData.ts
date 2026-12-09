import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import type { ITAsset, ITTicket, Employee, Branch, AssetHistoryEvent, ITAssetAccessScope, AssetStatusDefinition } from "../types";

import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from "../constants";
import { toast } from "@/components/Toast";
import type { AssetTaggingUpdate } from "../components/categories/types";

type AllBranchData = { assetStatuses: AssetStatusDefinition[]; assets: ITAsset[]; history: AssetHistoryEvent[]; employees: Employee[] };

interface ITManagementDataResponse {
    assetStatuses: AssetStatusDefinition[];
    assets: ITAsset[];
    /** Assets moved out of this BU by Change Status (Asset Movement only). */
    movedOutAssets?: ITAsset[];
    history: AssetHistoryEvent[];
    categories: AssetCategoryCardConfig[] | null;
    categoryVersion: string | null;
    tickets: ITTicket[];
    employees: Employee[];
    branches: Branch[];
    accessScope?: ITAssetAccessScope;
}

export function useITData() {
    const {
        isSuperAdmin,
        isBranchAdmin,
        userBranchId,
        targetBranch: selectedBranch,
        isPartnerBranchBlocked,
    } = useBranchScope();
    // Target branch scopes BU-specific inventory, staff and tagging; asset catalogs remain shared across BUs.
    const targetBranch = selectedBranch || (isSuperAdmin ? userBranchId : null);

    const scope = useRef(targetBranch);
    scope.current = targetBranch;
    const categorySaving = useRef(new Set<string>());
    const categoryRevision = useRef(0);
    const requestNumber = useRef(0);
    const [loadedBranch, setLoadedBranch] = useState<string | null | undefined>(undefined);
    const [history, setHistory] = useState<AssetHistoryEvent[]>([]);
    const [categories, setCategories] = useState<AssetCategoryCardConfig[]>(STANDARD_ASSET_CATEGORIES);
    const [categoryVersion, setCategoryVersion] = useState<string | null>(null);
    const [assets, setAssets] = useState<ITAsset[]>([]);
    const [assetStatuses, setAssetStatuses] = useState<AssetStatusDefinition[]>([]);
    const [movedOutAssets, setMovedOutAssets] = useState<ITAsset[]>([]);
    const [tickets, setTickets] = useState<ITTicket[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [branches, setBranches] = useState<Branch[]>([]);
    const defaultScope = useCallback((): ITAssetAccessScope => ({
        tier: isSuperAdmin ? "all" : "branch",
        canManage: true,
        canManageSettings: isSuperAdmin || isBranchAdmin,
        departments: [],
        divisions: [],
    }), [isSuperAdmin, isBranchAdmin]);
    const [accessScope, setAccessScope] = useState<ITAssetAccessScope>(defaultScope);
    const [loading, setLoading] = useState(true);
    const [initialized, setInitialized] = useState(false);
    const [loadError, setLoadError] = useState("");
    // "All Business Units" view (super admins, on by default): list pages show every BU's assets,
    // history and staff, while forms and new records still use the selected BU (`targetBranch`).
    const [allBranchesChoice, setAllBranches] = useState(true);
    const allBranches = isSuperAdmin && allBranchesChoice && !isPartnerBranchBlocked;
    const allBranchesRef = useRef(allBranches);
    allBranchesRef.current = allBranches;
    const allRequest = useRef(0);
    const [allData, setAllData] = useState<AllBranchData | null>(null);
    const [allLoadError, setAllLoadError] = useState('');
    const loadAll = useCallback(async () => {
        const request = ++allRequest.current;
        try {
            const data = await api.get<ITManagementDataResponse>("/it/assets/overview?all=true");
            if (request !== allRequest.current || !allBranchesRef.current) return;
            setAllData({ assetStatuses: data.assetStatuses ?? [], assets: data.assets ?? [], history: data.history ?? [], employees: data.employees ?? [] });
            setAllLoadError('');
        } catch (err) {
            console.error("Failed to load all business units:", err);
            if (request === allRequest.current && allBranchesRef.current) {
                setAllLoadError(err instanceof Error ? err.message : "Failed to load assets");
            }
        }
    }, []);
    useEffect(() => {
        if (!allBranches) {
            allRequest.current++;
            setAllData(null);
            setAllLoadError('');
            return;
        }
        void loadAll();
    }, [allBranches, loadAll]);

    const loadData = useCallback(async () => {
        if (allBranchesRef.current) void loadAll();
        const request = ++requestNumber.current;
        const revision = categoryRevision.current;
        try {
            const params = new URLSearchParams();
            if (targetBranch && !isPartnerBranchBlocked) params.set("branchId", targetBranch);
            const data = await api.get<ITManagementDataResponse>(
                `/it/assets/overview${params.size ? `?${params}` : ""}`,
            );
            if (scope.current !== targetBranch || request !== requestNumber.current) return;
            setLoadError("");
            setBranches(data.branches);
            setAssetStatuses(data.assetStatuses ?? []);
            const scopeKey = targetBranch || "__global__";
            if (isPartnerBranchBlocked) {
                setHistory([]);
                setCategories([]);
                setCategoryVersion(null);
                setAssets([]);
                setMovedOutAssets([]);
                setTickets([]);
                setEmployees([]);
                setAccessScope(defaultScope());
            } else {
                if (revision === categoryRevision.current && !categorySaving.current.has(scopeKey)) {
                    setCategories(data.categories ?? STANDARD_ASSET_CATEGORIES);
                    setCategoryVersion(data.categoryVersion ?? null);
                }
                if (data.accessScope) setAccessScope(data.accessScope);
                setHistory(targetBranch ? (data.history ?? []) : []);
                setAssets(targetBranch ? data.assets : []);
                setMovedOutAssets(targetBranch ? data.movedOutAssets ?? [] : []);
                setTickets(targetBranch ? data.tickets : []);
                setEmployees(targetBranch ? data.employees : []);
            }
        } catch (err) {
            console.error("Failed to load IT data:", err);
            if (scope.current === targetBranch && request === requestNumber.current)
                setLoadError(err instanceof Error ? err.message : "Failed to load assets");
        } finally {
            if (scope.current === targetBranch && request === requestNumber.current) {
                setLoading(false);
                setLoadedBranch(targetBranch);
            }
        }
    }, [isPartnerBranchBlocked, targetBranch, defaultScope, loadAll]);

    useEffect(() => {
        setLoading(true);
        setLoadError("");
        setAssets([]);
        setMovedOutAssets([]);
        setTickets([]);
        setEmployees([]);
        setHistory([]);
        setCategories([]);
        setCategoryVersion(null);
        loadData();
        const refreshTimer = window.setInterval(() => void loadData(), 30_000);
        return () => window.clearInterval(refreshTimer);
    }, [loadData]);

    const branchReady = loadedBranch === targetBranch && !isPartnerBranchBlocked;
    const refreshing = loading || loadedBranch !== targetBranch || (allBranches && !allData && !allLoadError);
    useEffect(() => {
        if (!refreshing) setInitialized(true);
    }, [refreshing]);

    const saveCategories = useCallback(
        async (next: AssetCategoryCardConfig[], tagging?: AssetTaggingUpdate) => {
            const scopeKey = targetBranch || "__global__";
            if (refreshing || isPartnerBranchBlocked || (tagging && !targetBranch) || categorySaving.current.has(scopeKey))
                return false;
            categorySaving.current.add(scopeKey);
            categoryRevision.current++;
            try {
                // Persist the displayed defaults first so their stable IDs can drive the first rename too.
                let version = categoryVersion;
                if (version === null) {
                    const baseline = await api.put<{ version: string }>("/it/assets/categories", {
                        ...(targetBranch ? { branch_id: targetBranch } : {}),
                        version: null,
                        categories,
                    });
                    version = baseline.version;
                    if (scope.current !== targetBranch) return false;
                    setCategoryVersion(version);
                }
                const saved = await api.put<{ categories: AssetCategoryCardConfig[]; version: string }>(
                    "/it/assets/categories",
                    {
                        ...(targetBranch ? { branch_id: targetBranch } : {}),
                        version,
                        categories: next,
                        ...(tagging ? { tagging } : {}),
                    },
                );
                if (scope.current !== targetBranch) return false;
                setCategories(saved.categories);
                setCategoryVersion(saved.version);
                await loadData();
                return true;
            } catch (error) {
                toast("Error", error instanceof Error ? error.message : "Failed to save categories", "error");
                return false;
            } finally {
                categorySaving.current.delete(scopeKey);
            }
        },
        [targetBranch, refreshing, isPartnerBranchBlocked, categoryVersion, categories, loadData],
    );

    return {
        assetStatuses: allBranches ? allData?.assetStatuses ?? [] : branchReady ? assetStatuses : [],
        history: branchReady ? history : [],
        categories: branchReady ? categories : [],
        saveCategories,
        loadError: loadError || (allBranches ? allLoadError : ''),
        isSuperAdmin,
        isBranchAdmin,
        isPartnerBranchBlocked,
        userBranchId,
        targetBranch,
        assets: branchReady ? assets : [],
        setAssets,
        movedOutAssets: branchReady ? movedOutAssets : [],
        tickets: branchReady ? tickets : [],
        setTickets,
        employees: branchReady ? employees : [],
        branches,
        accessScope,
        loading: !initialized,
        refreshing,
        allBranches,
        setAllBranches,
        /** What list pages show: every BU in the All Business Units view, else the selected BU. */
        viewAssets: allBranches ? allData?.assets ?? [] : branchReady ? assets : [],
        viewHistory: allBranches ? allData?.history ?? [] : branchReady ? history : [],
        viewEmployees: allBranches ? allData?.employees ?? [] : branchReady ? employees : [],
        loadData,
    };
}
