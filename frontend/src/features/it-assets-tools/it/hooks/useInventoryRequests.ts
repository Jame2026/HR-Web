import { useEffect, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import type { AssetWorkflowRequest } from '../components/assignments/workflowTypes';

export function useInventoryRequests(branchId: string | null | undefined, enabled: boolean, revision: number) {
    const [state, setState] = useState<{
        branchId?: string | null;
        rows: AssetWorkflowRequest[];
        error: string;
        loading: boolean;
    }>({ rows: [], error: '', loading: true });
    useEffect(() => {
        let cancelled = false;
        if (!enabled || !branchId) return;
        setState((previous) => ({ ...previous, loading: true }));
        api.get<AssetWorkflowRequest[]>(`/it/assets/requests?scope=management&branchId=${encodeURIComponent(branchId)}`)
            .then((rows) => {
                if (!cancelled) setState({ branchId, rows, error: '', loading: false });
            })
            .catch((error) => {
                if (!cancelled) setState({ branchId, rows: [], error: error.message, loading: false });
            });
        return () => {
            cancelled = true;
        };
    }, [branchId, enabled, revision]);
    return enabled && state.branchId === branchId ? state : { rows: [], error: '', loading: enabled && !!branchId };
}
