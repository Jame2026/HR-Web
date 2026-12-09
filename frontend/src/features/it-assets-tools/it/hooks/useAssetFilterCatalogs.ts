import { useEffect, useState } from 'react';
import { api } from '@/shared/lib/apiClient';
import type { AssetCategoryCardConfig } from '../constants';
import type { AssetConditionSettings, AssetWorkSite } from './useAssetFormOptions';

/** Filters include saved options even when no current record uses them. */
export function useAssetFilterCatalogs(includeCategories = false, includeSites = false) {
    const [conditions, setConditions] = useState<string[]>([]);
    const [categories, setCategories] = useState<string[]>([]);
    const [sites, setSites] = useState<string[]>([]);
    useEffect(() => {
        let cancelled = false;
        const requests = [
            api.get<AssetConditionSettings>('/it/assets/conditions').then(data => {
                if (!cancelled) setConditions(data.conditions.map(item => item.name));
            }),
            ...(includeCategories ? [api.get<{ categories: AssetCategoryCardConfig[] | null }>('/it/assets/categories').then(data => {
                if (!cancelled) setCategories((data.categories || []).map(item => item.name));
            })] : []),
            ...(includeSites ? [api.get<AssetWorkSite[]>('/reference/work-locations').then(data => {
                if (!cancelled) setSites(data.map(item => item.name));
            })] : []),
        ];
        void Promise.allSettled(requests).then(results => {
            if (cancelled) return;
            for (const result of results) {
                if (result.status === 'rejected') console.error('Failed to load asset filter options:', result.reason);
            }
        });
        return () => { cancelled = true; };
    }, [includeCategories, includeSites]);
    return { conditions, categories, sites };
}
