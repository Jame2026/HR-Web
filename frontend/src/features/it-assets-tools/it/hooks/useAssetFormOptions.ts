import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { AssetConditionItem, AssetStatusDefinition } from "../types";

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

export interface AssetBrandSettings {
    version: string | null;
    brands: AssetConditionItem[];
}

/** Asset Change Status Types (Settings → Change Status Type). */
export interface AssetStatusTypeSettings {
    version: string | null;
    statusTypes: AssetConditionItem[];
}

/** Fetch only saved options for the current business unit, including on refresh. */
export function useAssetFormOptions(isOpen: boolean, branchId: string, includeBrands = false) {
    const requestNumber = useRef(0);
    const [options, setOptions] = useState<{
        branchId: string;
        sharedLoaded: boolean;
        conditions: AssetConditionItem[];
        purposes: AssetConditionItem[];
        brands: AssetConditionItem[];
        sites: AssetWorkSite[];
        statuses: AssetStatusDefinition[];
        loading: boolean;
        error: string | null;
    }>({
        branchId: "",
        sharedLoaded: false,
        conditions: [],
        purposes: [],
        brands: [],
        sites: [],
        statuses: [],
        loading: false,
        error: null,
    });

    const refresh = useCallback(async () => {
        const request = ++requestNumber.current;
        setOptions((previous) => ({
            ...previous,
            branchId,
            sites: previous.branchId === branchId ? previous.sites : [],
            loading: true,
            error: null,
        }));
        try {
            const sitePromise = branchId
                ? api.get<AssetWorkSite[]>(`/reference/work-locations?${new URLSearchParams({ branchId })}`)
                : Promise.resolve<AssetWorkSite[]>([]);
            const [config, sites, purposeConfig, brandConfig, statuses] = await Promise.all([
                api.get<AssetConditionSettings>("/it/assets/conditions"),
                sitePromise,
                api.get<AssetPurposeSettings>("/it/assets/purposes"),
                includeBrands ? api.get<AssetBrandSettings>("/it/assets/brands") : Promise.resolve(null),
                api.get<AssetStatusDefinition[]>("/it/assets/statuses"),
            ]);
            if (request !== requestNumber.current) return;
            setOptions({
                branchId,
                sharedLoaded: true,
                conditions: config.conditions.filter((item) => item.status === "Active"),
                purposes: purposeConfig.purposes.filter((item) => item.status === "Active"),
                brands: brandConfig?.brands.filter((item) => item.status === "Active") ?? [],
                statuses,
                sites: branchId ? sites.filter((site) => site.branch_id === branchId) : [],
                loading: false,
                error: null,
            });
        } catch (error) {
            if (request !== requestNumber.current) return;
            setOptions({
                branchId,
                sharedLoaded: false,
                conditions: [],
                purposes: [],
                brands: [],
                sites: [],
                statuses: [],
                loading: false,
                error: error instanceof Error ? error.message : "Failed to load asset options",
            });
        }
    }, [branchId, includeBrands]);

    const cancelPending = useCallback(() => {
        requestNumber.current++;
    }, []);
    useEffect(() => {
        if (isOpen) void refresh();
        return cancelPending;
    }, [isOpen, refresh, cancelPending]);

    const currentBranch = options.branchId === branchId;
    return {
        statuses: options.sharedLoaded ? options.statuses : [],
        conditions: options.sharedLoaded ? options.conditions : [],
        purposes: options.sharedLoaded ? options.purposes : [],
        brands: options.sharedLoaded ? options.brands : [],
        workSites: currentBranch ? options.sites : [],
        loading: options.loading || !options.sharedLoaded || (!!branchId && !currentBranch),
        error: currentBranch ? options.error : null,
        refresh,
    };
}
