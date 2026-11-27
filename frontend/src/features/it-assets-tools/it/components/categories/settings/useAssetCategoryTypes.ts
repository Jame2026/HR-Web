import { useCallback, useEffect, useRef, useState } from "react";
import { useBranchScope } from "@/context/BranchContext";
import { api } from "@/shared/lib/apiClient";
import { toast } from "@/components/Toast";
import { uiText } from "@/i18n/ui-text";
import type { AssetCategoryType } from "../types";

interface CategoryTypeConfig {
    version: string | null;
    types: AssetCategoryType[];
}

export function useAssetCategoryTypes(canManage: boolean) {
    const { targetBranch, isPartnerBranchBlocked } = useBranchScope();
    const branchId = isPartnerBranchBlocked ? null : targetBranch;
    const scope = useRef(branchId);
    scope.current = branchId;
    const requests = useRef(0);
    const pending = useRef(false);
    const [config, setConfig] = useState<CategoryTypeConfig & { branchId: string | null }>({
        branchId: null,
        version: null,
        types: [],
    });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);

    const reload = useCallback(async () => {
        const request = ++requests.current;
        setError(false);
        setLoading(!!branchId);
        if (!branchId) {
            setConfig({ branchId: null, version: null, types: [] });
            return;
        }
        try {
            const data = await api.get<CategoryTypeConfig>(
                `/it/assets/category-types?${new URLSearchParams({ branchId })}`,
            );
            if (request === requests.current && scope.current === branchId) setConfig({ ...data, branchId });
        } catch {
            if (request === requests.current && scope.current === branchId) setError(true);
        } finally {
            if (request === requests.current) setLoading(false);
        }
    }, [branchId]);
    const cancelPending = useCallback(() => {
        requests.current++;
    }, []);
    useEffect(() => {
        void reload();
        return cancelPending;
    }, [reload, cancelPending]);

    const ready = !!branchId && config.branchId === branchId && !loading && !error;
    const save = async (types: AssetCategoryType[]) => {
        if (!canManage || !ready || pending.current) return false;
        pending.current = true;
        setSaving(true);
        try {
            const data = await api.put<CategoryTypeConfig>("/it/assets/category-types", {
                branch_id: branchId,
                version: config.version,
                types,
            });
            if (scope.current !== branchId) return false;
            setConfig({ ...data, branchId });
            toast(uiText("Saved"), uiText("Category types saved successfully."), "success");
            return true;
        } catch (error) {
            toast(
                uiText("Error"),
                error instanceof Error ? error.message : uiText("Failed to save category types"),
                "error",
            );
            if (scope.current === branchId) await reload();
            return false;
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    return { types: ready ? config.types : [], loading, saving, error, ready, reload, save, branchId };
}
