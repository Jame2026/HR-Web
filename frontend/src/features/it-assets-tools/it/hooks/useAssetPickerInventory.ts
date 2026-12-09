import { useEffect, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import { useBranchScope } from '@/context/BranchContext';
import { useAssetBuScope } from '../components/shared/assetBuScope';
import type { Branch, ITAsset } from '../types';

/** The picker's BU filter is local to the form and independent of the list page's selected BU. */
export function useAssetPickerInventory(open: boolean, scopedAssets: ITAsset[]) {
    const canViewAll = !!useAssetBuScope()?.canViewAll;
    const { visibleBranches } = useBranchScope();
    const [data, setData] = useState<{ assets: ITAsset[]; branches: Branch[] } | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [reload, setReload] = useState(0);
    useEffect(() => {
        if (!open || !canViewAll) return;
        let cancelled = false;
        setLoading(true);
        setError('');
        api.get<{ assets: ITAsset[]; branches: Branch[] }>('/it/assets/overview?all=true')
            .then((result) => {
                if (!cancelled) setData({ assets: result.assets, branches: result.branches });
            })
            .catch((cause) => {
                if (!cancelled) setError(cause instanceof Error ? cause.message : 'Failed to load assets');
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });
        return () => { cancelled = true; };
    }, [open, canViewAll, reload]);
    const assets = canViewAll && data ? data.assets : scopedAssets;
    return {
        assets,
        // Directory options must include permitted BUs even when their inventory is empty.
        branches: [...new Map([
            ...(canViewAll ? data?.branches ?? [] : []),
            ...visibleBranches,
        ].map((branch) => [branch.id, branch])).values()],
        loading: open && canViewAll && (loading || (!data && !error)),
        error: canViewAll ? error : '',
        retry: () => setReload((value) => value + 1),
    };
}
