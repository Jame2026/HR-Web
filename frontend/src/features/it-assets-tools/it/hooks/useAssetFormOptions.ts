import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { AssetConditionItem } from "../types";

export interface AssetWorkSite {
    id: string;
    name: string;
    branch_id: string | null;
}

export interface AssetConditionSettings {
    version: string | null;
    conditions: AssetConditionItem[];
}

export interface AssetPurposeSettings {
    version: string | null;
    purposes: AssetConditionItem[];
}

/** Fetch only saved options for the current business unit, including on refresh. */
export function useAssetFormOptions(isOpen: boolean, branchId: string) {
    const requestNumber = useRef(0);
    const [options, setOptions] = useState<{
        branchId: string;
        conditions: AssetConditionItem[];
        purposes: AssetConditionItem[];
        sites: AssetWorkSite[];
        loading: boolean;
        error: string | null;
    }>({ branchId: "", conditions: [], purposes: [], sites: [], loading: false, error: null });

    const refresh = useCallback(async () => {
        const request = ++requestNumber.current;
        setOptions({ branchId, conditions: [], purposes: [], sites: [], loading: !!branchId, error: null });
        if (!branchId) return;
        try {
            const query = new URLSearchParams({ branchId });
            const [config, sites, purposeConfig] = await Promise.all([
                api.get<AssetConditionSettings>(`/it/assets/conditions?${query}`),
                api.get<AssetWorkSite[]>(`/reference/work-locations?${query}`),
                api.get<AssetPurposeSettings>(`/it/assets/purposes?${query}`),
            ]);
            if (request !== requestNumber.current) return;
            setOptions({
                branchId,
                conditions: config.conditions.filter((item) => item.status === "Active"),
                purposes: purposeConfig.purposes.filter((item) => item.status === "Active"),
                sites: sites.filter((site) => site.branch_id === branchId),
                loading: false,
                error: null,
            });
        } catch (error) {
            if (request !== requestNumber.current) return;
            setOptions({
                branchId,
                conditions: [],
                purposes: [],
                sites: [],
                loading: false,
                error: error instanceof Error ? error.message : "Failed to load asset options",
            });
        }
    }, [branchId]);

    const cancelPending = useCallback(() => {
        requestNumber.current++;
    }, []);
    useEffect(() => {
        if (isOpen) void refresh();
        return cancelPending;
    }, [isOpen, refresh, cancelPending]);

    const current = options.branchId === branchId;
    return {
        conditions: current ? options.conditions : [],
        purposes: current ? options.purposes : [],
        workSites: current ? options.sites : [],
        loading: !!branchId && (!current || options.loading),
        error: current ? options.error : null,
        refresh,
    };
}
