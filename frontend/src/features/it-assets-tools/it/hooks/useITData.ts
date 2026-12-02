import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "@/shared/lib/apiClient";
import { useBranchScope } from "@/context/BranchContext";
import type { ITAsset, ITTicket, Employee, Branch, AssetHistoryEvent, ITAssetAccessScope } from "../types";

import { STANDARD_ASSET_CATEGORIES, type AssetCategoryCardConfig } from "../constants";
import { toast } from "@/components/Toast";
import type { AssetTaggingUpdate } from "../components/categories/types";

interface ITManagementDataResponse {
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
    const [loadError, setLoadError] = useState("");

    const loadData = useCallback(async () => {
        const request = ++requestNumber.current;
        const revision = categoryRevision.current;
        try {
            const params = new URLSearchParams();
            if (targetBranch && !isPartnerBranchBlocked) params.set("branchId", targetBranch);
            const data = await api.get<ITManagementDataResponse>(
                `/it/management-data${params.size ? `?${params}` : ""}`,
            );
            if (scope.current !== targetBranch || request !== requestNumber.current) return;
            setLoadError("");
            setBranches(data.branches);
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
    }, [isPartnerBranchBlocked, targetBranch, defaultScope]);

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

    const saveCategories = useCallback(
        async (next: AssetCategoryCardConfig[], tagging?: AssetTaggingUpdate) => {
            const scopeKey = targetBranch || "__global__";
            if (isPartnerBranchBlocked || (tagging && !targetBranch) || categorySaving.current.has(scopeKey))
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
        [targetBranch, isPartnerBranchBlocked, categoryVersion, categories, loadData],
    );

    return {
        history,
        categories,
        saveCategories,
        loadError,
        isSuperAdmin,
        isBranchAdmin,
        isPartnerBranchBlocked,
        userBranchId,
        targetBranch,
        assets,
        setAssets,
        movedOutAssets,
        tickets,
        setTickets,
        employees,
        branches,
        accessScope,
        loading: loading || loadedBranch !== targetBranch,
        loadData,
    };
}
