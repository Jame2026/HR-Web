import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from '@/i18n/ui-text';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { AssetLocation, AssetConditionItem } from '../../types';
import { useBranchScope } from '@/context/BranchContext';
import { usePermissions } from '@/features/auth';
import { api } from '@/shared/lib/apiClient';
import { toast } from '@/components/Toast';
import type { AssetWorkSite } from '../../hooks/useAssetFormOptions';
import type { SettingsTabType } from './types';

const CATALOG_FIELDS = {
    conditions: 'conditions',
    purposes: 'purposes',
    brands: 'brands',
    'status-types': 'statusTypes',
} as const;
const LOCATIONS_ENDPOINT = '/reference/work-locations';

type CatalogTab = keyof typeof CATALOG_FIELDS;
type Catalog = { version: string | null; items: AssetConditionItem[] };
type CatalogResponse<T extends CatalogTab> = { version: string | null } &
    Record<(typeof CATALOG_FIELDS)[T], AssetConditionItem[]>;
type InventorySite = AssetWorkSite & { description?: string | null };
type InventorySettingsData = {
    branchId: string | null;
    sites: InventorySite[];
    catalogs: Record<CatalogTab, Catalog>;
};

function readCatalog<T extends CatalogTab>(tab: T, response: CatalogResponse<T>): Catalog {
    return { version: response.version, items: response[CATALOG_FIELDS[tab]] };
}

async function loadCatalog<T extends CatalogTab>(tab: T) {
    const response = await api.get<CatalogResponse<T>>(`/it/assets/${tab}`);
    return readCatalog(tab, response);
}

export function useInventorySettings(
    canManage: boolean,
    initialTab: SettingsTabType = 'locations',
    assetBranchId?: string | null,
) {
    const { targetBranch, selectedBranchId, isPartnerBranchBlocked, branches: branchEntries } = useBranchScope();
    // The branch list also holds sites (is_site); only real business units belong in BU lists.
    const branches = useMemo(() => branchEntries.filter((branch) => !branch.is_site), [branchEntries]);
    const { can } = usePermissions();
    const branchId = isPartnerBranchBlocked ? null : assetBranchId ?? targetBranch;
    const canBrowseLocations = Boolean(branchId) || selectedBranchId === 'all';
    const scope = useRef(branchId);
    scope.current = branchId;
    const requestNumber = useRef(0);
    const pending = useRef(false);
    const [data, setData] = useState<InventorySettingsData | null>(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [activeTab, setActiveTab] = useState<SettingsTabType>(initialTab);
    const canManageLocations = canManage && can('branches');
    const canWrite = activeTab === 'locations' ? canManageLocations : canManage;
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formName, setFormName] = useState('');
    const [formRemark, setFormRemark] = useState('');
    // Locations are created/edited for a chosen business unit (defaults to the selected one).
    const [formBranchId, setFormBranchId] = useState('');

    const ready = !isPartnerBranchBlocked && !loading && !loadError && data?.branchId === branchId
        && (activeTab !== 'locations' || canBrowseLocations);
    const catalogTab = activeTab === 'locations' ? null : activeTab;
    const currentSettings = (catalogTab ? data?.catalogs[catalogTab].items : undefined) ?? [];

    const reload = useCallback(async () => {
        const request = ++requestNumber.current;
        setData(null);
        setLoadError(false);
        setLoading(!isPartnerBranchBlocked);
        if (isPartnerBranchBlocked) return;

        const isCurrent = () => request === requestNumber.current && scope.current === branchId;
        try {
            const [sites, conditions, purposes, brands, statusTypes] = await Promise.all([
                canBrowseLocations ? api.get<InventorySite[]>(LOCATIONS_ENDPOINT) : Promise.resolve([]),
                loadCatalog('conditions'),
                loadCatalog('purposes'),
                loadCatalog('brands'),
                loadCatalog('status-types'),
            ]);
            if (isCurrent()) {
                setData({
                    branchId,
                    sites,
                    catalogs: { conditions, purposes, brands, 'status-types': statusTypes },
                });
            }
        } catch {
            if (isCurrent()) setLoadError(true);
        } finally {
            if (isCurrent()) setLoading(false);
        }
    }, [branchId, canBrowseLocations, isPartnerBranchBlocked]);

    const invalidateLoad = useCallback(() => { requestNumber.current++; }, []);
    useEffect(() => {
        setIsModalOpen(false);
        void reload();
        return invalidateLoad;
    }, [invalidateLoad, reload]);

    const locations = useMemo(() => {
        const branchNames = new Map(branches.map(branch => [branch.id, branch.name]));
        const items: (AssetLocation & { businessUnit: string })[] = [];
        for (const site of data?.sites ?? []) {
            if (!site.branch_id) continue;
            const businessUnit = branchNames.get(site.branch_id);
            if (businessUnit === undefined) continue;
            items.push({
                id: site.id,
                name: site.name,
                remark: site.description || '',
                status: 'Active',
                branchId: site.branch_id,
                businessUnit,
            });
        }
        return items.sort((a, b) => a.businessUnit.localeCompare(b.businessUnit) || a.name.localeCompare(b.name));
    }, [data?.sites, branches]);

    const handleTabChange = useCallback((tab: SettingsTabType) => {
        if (pending.current) return false;
        setActiveTab(tab);
        setSearchQuery('');
        setStatusFilter('all');
        setIsModalOpen(false);
        return true;
    }, []);

    function openEditor(item?: AssetLocation | AssetConditionItem) {
        if (!ready || !canWrite || pending.current) return;
        setEditingId(item?.id ?? null);
        setFormName(item?.name ?? '');
        setFormRemark(item?.remark || '');
        const itemBranchId = item && 'branchId' in item ? item.branchId : undefined;
        setFormBranchId(itemBranchId || branchId || '');
        setIsModalOpen(true);
    }

    async function saveCatalog<T extends CatalogTab>(tab: T, items: AssetConditionItem[]) {
        const response = await api.put<CatalogResponse<T>>(`/it/assets/${tab}`, {
            version: data?.catalogs[tab].version ?? null,
            [CATALOG_FIELDS[tab]]: items,
        });
        const saved = readCatalog(tab, response);
        if (scope.current === branchId) {
            setData(current => current?.branchId === branchId
                ? { ...current, catalogs: { ...current.catalogs, [tab]: saved } }
                : current);
        }
    }

    async function runWrite(operation: () => Promise<boolean>, fallbackError: string) {
        if (!ready || !canWrite || pending.current) return false;
        pending.current = true;
        setSaving(true);
        try {
            return await operation();
        } catch (error) {
            toast(appUiText('Error'), error instanceof Error ? error.message : appUiText(fallbackError), 'error');
            if (scope.current === branchId) await reload();
            return false;
        } finally {
            pending.current = false;
            setSaving(false);
        }
    }

    async function handleDelete(ids: string[]) {
        if (!ids.length) return false;

        return runWrite(async () => {
            const message = ids.length === 1
                ? appUiText('Are you sure you want to remove this entry?')
                : appUiText('Delete Selected ({{value0}})', { value0: ids.length }) + '?';
            if (!await confirmAction(message) || scope.current !== branchId) return false;

            if (catalogTab) {
                const selected = new Set(ids);
                await saveCatalog(catalogTab, currentSettings.filter(item => !selected.has(item.id)));
            } else {
                const results = await Promise.allSettled(
                    ids.map(id => api.delete(`${LOCATIONS_ENDPOINT}/${encodeURIComponent(id)}`)),
                );
                const failures = results.filter(result => result.status === 'rejected');
                if (failures.length) {
                    const messages = failures.map(({ reason }) =>
                        reason instanceof Error ? reason.message : appUiText('Failed to delete entry'),
                    );
                    throw new Error([...new Set(messages)].join(' '));
                }
            }

            if (scope.current !== branchId) return false;
            await reload();
            toast(appUiText('Removed'), appUiText(ids.length === 1 ? 'Entry deleted successfully.' : 'Deleted'), 'success');
            return true;
        }, 'Failed to delete entry');
    }

    async function importSettings(items: AssetConditionItem[]) {
        if (!catalogTab) return false;

        return runWrite(async () => {
            await saveCatalog(catalogTab, items);
            return scope.current === branchId;
        }, 'Failed to save settings');
    }

    async function handleSave(event: React.FormEvent) {
        event.preventDefault();
        const name = formName.trim();
        const remark = formRemark.trim();
        if (!name || (!catalogTab && !formBranchId)) return;

        await runWrite(async () => {
            if (catalogTab) {
                const item: AssetConditionItem = {
                    id: editingId || crypto.randomUUID(),
                    name,
                    remark,
                    status: currentSettings.find(existing => existing.id === editingId)?.status || 'Active',
                };
                const items = editingId
                    ? currentSettings.map(existing => existing.id === editingId ? item : existing)
                    : [...currentSettings, item];
                await saveCatalog(catalogTab, items);
            } else {
                const body = { name, description: remark, branch_id: formBranchId };
                if (editingId) await api.put(`${LOCATIONS_ENDPOINT}/${encodeURIComponent(editingId)}`, body);
                else await api.post(LOCATIONS_ENDPOINT, body);
            }

            if (scope.current !== branchId) return false;
            setIsModalOpen(false);
            await reload();
            toast(appUiText('Saved'), appUiText('Settings saved successfully.'), 'success');
            return true;
        }, 'Failed to save settings');
    }

    const query = searchQuery.trim().toLowerCase();
    const currentItems = ready
        ? (catalogTab ? currentSettings : locations).filter(item =>
            (statusFilter === 'all' || item.status === statusFilter) &&
            (!query || [item.name, item.remark, 'businessUnit' in item ? item.businessUnit : '']
                .some(value => typeof value === 'string' && value.toLowerCase().includes(query))),
        )
        : [];

    return {
        activeTab,
        handleTabChange,
        searchQuery,
        setSearchQuery,
        statusFilter,
        setStatusFilter,
        isModalOpen,
        setIsModalOpen,
        formName,
        setFormName,
        formRemark,
        setFormRemark,
        formBranchId,
        setFormBranchId,
        branchOptions: branches,
        handleOpenAdd: () => openEditor(),
        handleOpenEdit: openEditor,
        handleDelete,
        importSettings,
        settingItems: currentSettings,
        handleSave,
        currentItems,
        loading,
        saving,
        loadError,
        reload,
        ready,
        canManageLocations,
    };
}
