import { useEffect, useState } from 'react';
import { api } from '@/shared/lib/apiClient';

interface Preview {
    taggingMode: 'Manual' | 'Auto';
    nextTag?: string | null;
}

export function useAssetTagPreview(open: boolean, branchId: string, category: string, editing: boolean) {
    const scope = JSON.stringify([branchId, category, editing]);
    const [state, setState] = useState<{ scope: string; data?: Preview; error?: boolean } | null>(null);
    const [reload, setReload] = useState(0);
    useEffect(() => {
        if (!open || !branchId) return;
        let cancelled = false;
        setState(null);
        const query = new URLSearchParams({ branchId });
        if (category && !editing) query.set('category', category);
        api.get<{ settings: { taggingMode: 'Manual' | 'Auto' }; nextTag?: string | null }>(
            `/it/assets/tagging?${query}`,
        )
            .then((result) => {
                if (!cancelled)
                    setState({ scope, data: { taggingMode: result.settings.taggingMode, nextTag: result.nextTag } });
            })
            .catch(() => {
                if (!cancelled) setState({ scope, error: true });
            });
        return () => {
            cancelled = true;
        };
    }, [open, branchId, category, editing, scope, reload]);
    const current = state?.scope === scope ? state : null;
    return {
        auto: current?.data?.taggingMode !== 'Manual',
        tag: current?.data?.nextTag || '',
        loading: !!open && !!branchId && !current,
        error: !!current?.error,
        refresh: () => setReload((value) => value + 1),
    };
}
