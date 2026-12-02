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
    const { isPartnerBranchBlocked } = useBranchScope();
    const active = !isPartnerBranchBlocked;
    const scope = useRef(active);
    scope.current = active;
    const requests = useRef(0);
    const pending = useRef(false);
    const [config, setConfig] = useState<CategoryTypeConfig & { loaded: boolean }>({
        loaded: false,
        version: null,
        types: [],
    });
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(false);

    const reload = useCallback(async () => {
        const request = ++requests.current;
        setError(false);
        setLoading(active);
        if (!active) {
            setConfig({ loaded: false, version: null, types: [] });
            return;
        }
        try {
            const data = await api.get<CategoryTypeConfig>("/it/assets/category-types");
            if (request === requests.current && scope.current) setConfig({ ...data, loaded: true });
        } catch {
            if (request === requests.current && scope.current) setError(true);
        } finally {
            if (request === requests.current) setLoading(false);
        }
    }, [active]);
    const cancelPending = useCallback(() => {
        requests.current++;
    }, []);
    useEffect(() => {
        void reload();
        return cancelPending;
    }, [reload, cancelPending]);

    const ready = active && config.loaded && !loading && !error;
    const save = async (types: AssetCategoryType[]) => {
        if (!canManage || !ready || pending.current) return false;
        pending.current = true;
        setSaving(true);
        try {
            const data = await api.put<CategoryTypeConfig>("/it/assets/category-types", {
                version: config.version,
                types,
            });
            if (!scope.current) return false;
            setConfig({ ...data, loaded: true });
            toast(uiText("Saved"), uiText("Category types saved successfully."), "success");
            return true;
        } catch (error) {
            toast(
                uiText("Error"),
                error instanceof Error ? error.message : uiText("Failed to save category types"),
                "error",
            );
            if (scope.current) await reload();
            return false;
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    return { types: ready ? config.types : [], loading, saving, error, ready, reload, save };
}
