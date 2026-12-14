import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from '@/i18n/ui-text';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { AssetLocation, AssetConditionItem } from '../../types';
import { useBranchScope } from '@/context/BranchContext';
import { usePermissions } from '@/features/auth';
import { api } from '@/shared/lib/apiClient';
import { toast } from '@/components/Toast';
import type { AssetBrandSettings, AssetConditionSettings, AssetPurposeSettings, AssetStatusTypeSettings } from '../../hooks/useAssetFormOptions';
import type { SettingsTabType } from './types';

export function useInventorySettings(canManage: boolean, initialTab: SettingsTabType = 'locations', assetBranchId?: string | null) {
    const { targetBranch, isPartnerBranchBlocked, branches: branchEntries } = useBranchScope();
    // The branch list also holds sites (is_site); only real business units belong in BU lists.
    const branches = useMemo(() => branchEntries.filter((branch) => !branch.is_site), [branchEntries]);
    const { can } = usePermissions();
    const branchId = !isPartnerBranchBlocked ? assetBranchId ?? targetBranch : null;
    const scope = useRef(branchId);
    scope.current = branchId;
    const requestNumber = useRef(0);
    const pending = useRef(false);
    const [loadedBranch, setLoadedBranch] = useState<string | null>(null);
    const [sharedLoaded, setSharedLoaded] = useState(false);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState(false);
    const [activeTab, setActiveTab] = useState<SettingsTabType>(initialTab);
    const canManageLocations = canManage && can('branches');
    const canWrite = activeTab === 'locations' ? canManageLocations : canManage;
    const [locations, setLocations] = useState<AssetLocation[]>([]);
    const [config, setConfig] = useState<AssetConditionSettings>({ version: null, conditions: [] });
    const [purposeConfig, setPurposeConfig] = useState<AssetPurposeSettings>({ version: null, purposes: [] });
    const [brandConfig, setBrandConfig] = useState<AssetBrandSettings>({ version: null, brands: [] });
    const [statusTypeConfig, setStatusTypeConfig] = useState<AssetStatusTypeSettings>({ version: null, statusTypes: [] });
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState<'all' | 'Active' | 'Inactive'>('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [formName, setFormName] = useState('');
    const [formRemark, setFormRemark] = useState('');
    // Locations are created/edited for a chosen business unit (defaults to the selected one).
    const [formBranchId, setFormBranchId] = useState('');

    const reload = useCallback(async () => {
        const request = ++requestNumber.current;
        setLocations([]);
        setConfig({ version: null, conditions: [] });
        setPurposeConfig({ version: null, purposes: [] });
        setBrandConfig({ version: null, brands: [] });
        setStatusTypeConfig({ version: null, statusTypes: [] });
        setSharedLoaded(false);
        setLoadError(false);
        setLoading(!isPartnerBranchBlocked);
        if (isPartnerBranchBlocked) return;
        try {
            // Locations from every business unit (new ones are still created in the selected BU).
            const sitesPromise = branchId
                ? api.get<Array<{ id: string; name: string; description?: string; branch_id: string }>>('/reference/work-locations')
                : Promise.resolve([]);
            const [sites, settings, purposeSettings, brandSettings, statusTypeSettings] = await Promise.all([
                sitesPromise,
                api.get<AssetConditionSettings>('/it/assets/conditions'),
                api.get<AssetPurposeSettings>('/it/assets/purposes'),
                api.get<AssetBrandSettings>('/it/assets/brands'),
                api.get<AssetStatusTypeSettings>('/it/assets/status-types'),
            ]);
            if (request !== requestNumber.current || scope.current !== branchId) return;
            const branchName = new Map(branches.map((branch) => [branch.id, branch.name]));
            setLocations(
                branchId
                    ? sites
                          // Every BU this user can access (super admins: all business units).
                          .filter((site) => branchName.has(site.branch_id))
                          .map((site) => ({
                              id: site.id,
                              name: site.name,
                              remark: site.description || '',
                              status: 'Active' as const,
                              branchId: site.branch_id,
                              businessUnit: branchName.get(site.branch_id) || '',
                          }))
                          .sort((a, b) => a.businessUnit.localeCompare(b.businessUnit) || a.name.localeCompare(b.name))
                    : [],
            );
            setConfig(settings);
            setPurposeConfig(purposeSettings);
            setBrandConfig(brandSettings);
            setStatusTypeConfig(statusTypeSettings);
            setSharedLoaded(true);
            setLoadedBranch(branchId);
        } catch {
            if (request === requestNumber.current && scope.current === branchId) setLoadError(true);
        } finally {
            if (request === requestNumber.current) setLoading(false);
        }
    }, [branchId, isPartnerBranchBlocked, branches]);

    const cancelPending = useCallback(() => {
        requestNumber.current++;
    }, []);
    useEffect(() => {
        setIsModalOpen(false);
        void reload();
        return cancelPending;
    }, [reload, cancelPending]);

    const ready =
        !isPartnerBranchBlocked &&
        !loading &&
        !loadError &&
        (activeTab === 'locations' ? !!branchId && loadedBranch === branchId : sharedLoaded);
    const handleTabChange = (tab: SettingsTabType) => {
        if (pending.current) return false;
        setActiveTab(tab);
        setSearchQuery('');
        setStatusFilter('all');
        setIsModalOpen(false);
        return true;
    };
    const handleOpenAdd = () => {
        if (!ready || !canWrite || pending.current) return;
        setEditingId(null);
        setFormName('');
        setFormRemark('');
        setFormBranchId(branchId || '');
        setIsModalOpen(true);
    };
    const handleOpenEdit = (item: AssetLocation | AssetConditionItem) => {
        if (!ready || !canWrite || pending.current) return;
        setEditingId(item.id);
        setFormName(item.name);
        setFormRemark(item.remark || '');
        setFormBranchId((item as AssetLocation).branchId || branchId || '');
        setIsModalOpen(true);
    };
    const settingItems = {
        conditions: config.conditions,
        purposes: purposeConfig.purposes,
        brands: brandConfig.brands,
        'status-types': statusTypeConfig.statusTypes,
    };
    const currentSettings = activeTab === 'locations' ? [] : settingItems[activeTab];
    const saveItems = async (items: AssetConditionItem[]) => {
        if (activeTab === 'purposes') {
            const saved = await api.put<AssetPurposeSettings>('/it/assets/purposes', {
                version: purposeConfig.version,
                purposes: items,
            });
            if (scope.current === branchId) setPurposeConfig(saved);
        } else if (activeTab === 'status-types') {
            const saved = await api.put<AssetStatusTypeSettings>('/it/assets/status-types', {
                version: statusTypeConfig.version,
                statusTypes: items,
            });
            if (scope.current === branchId) setStatusTypeConfig(saved);
        } else if (activeTab === 'brands') {
            const saved = await api.put<AssetBrandSettings>('/it/assets/brands', {
                version: brandConfig.version,
                brands: items,
            });
            if (scope.current === branchId) setBrandConfig(saved);
        } else {
            const saved = await api.put<AssetConditionSettings>('/it/assets/conditions', {
                version: config.version,
                conditions: items,
            });
            if (scope.current === branchId) setConfig(saved);
        }
    };
    const handleDelete = async (ids: string[]) => {
        if (!ready || !canWrite || !ids.length || pending.current) return false;
        pending.current = true;
        setSaving(true);
        try {
            const message = ids.length === 1
                ? appUiText('Are you sure you want to remove this entry?')
                : appUiText('Delete Selected ({{value0}})', { value0: ids.length }) + '?';
            if (!await confirmAction(message) || scope.current !== branchId) return false;
            if (activeTab === 'locations') {
                // Refresh the list after partial failures so successfully deleted sites are removed.
                const results = await Promise.allSettled(
                    ids.map((id) => api.delete(`/reference/work-locations/${encodeURIComponent(id)}`)),
                );
                const failures = results.filter((result) => result.status === 'rejected');
                if (failures.length) {
                    const message = failures.map(({ reason }) =>
                        reason instanceof Error ? reason.message : appUiText('Failed to delete entry'),
                    );
                    throw new Error([...new Set(message)].join(' '));
                }
            } else {
                const selected = new Set(ids);
                await saveItems(currentSettings.filter((item) => !selected.has(item.id)));
            }
            if (scope.current !== branchId) return false;
            await reload();
            toast(appUiText('Removed'), appUiText(ids.length === 1 ? 'Entry deleted successfully.' : 'Deleted'), 'success');
            return true;
        } catch (error) {
            toast(
                appUiText('Error'),
                error instanceof Error ? error.message : appUiText('Failed to delete entry'),
                'error',
            );
            if (scope.current === branchId) await reload();
            return false;
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    const importSettings = async (items: AssetConditionItem[]) => {
        if (!ready || !canWrite || activeTab === 'locations' || pending.current) return false;
        pending.current = true;
        setSaving(true);
        try {
            await saveItems(items);
            return scope.current === branchId;
        } catch (error) {
            toast(appUiText('Error'), error instanceof Error ? error.message : appUiText('Failed to save settings'), 'error');
            if (scope.current === branchId) await reload();
            return false;
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    const handleSave = async (event: React.FormEvent) => {
        event.preventDefault();
        if (!formName.trim() || !ready || !canWrite || pending.current) return;
        if (activeTab === 'locations' && !formBranchId) return;
        pending.current = true;
        setSaving(true);
        try {
            if (activeTab === 'locations') {
                const body = { name: formName.trim(), description: formRemark.trim(), branch_id: formBranchId };
                if (editingId) await api.put(`/reference/work-locations/${encodeURIComponent(editingId)}`, body);
                else await api.post('/reference/work-locations', body);
            } else {
                const item: AssetConditionItem = {
                    id: editingId || crypto.randomUUID(),
                    name: formName.trim(),
                    remark: formRemark.trim(),
                    status: currentSettings.find((item) => item.id === editingId)?.status || 'Active',
                };
                await saveItems(
                    editingId
                        ? currentSettings.map((existing) => (existing.id === editingId ? item : existing))
                        : [...currentSettings, item],
                );
            }
            if (scope.current !== branchId) return;
            setIsModalOpen(false);
            await reload();
            toast(appUiText('Saved'), appUiText('Settings saved successfully.'), 'success');
        } catch (error) {
            toast(
                appUiText('Error'),
                error instanceof Error ? error.message : appUiText('Failed to save settings'),
                'error',
            );
            if (scope.current === branchId) await reload();
        } finally {
            pending.current = false;
            setSaving(false);
        }
    };
    const query = searchQuery.trim().toLowerCase();
    const currentItems = !ready
        ? []
        : (activeTab === 'locations' ? locations : currentSettings).filter(
              (item) =>
                  (statusFilter === 'all' || item.status === statusFilter) &&
                  (!query ||
                      item.name.toLowerCase().includes(query) ||
                      (item.remark || '').toLowerCase().includes(query) ||
                      ((item as AssetLocation).businessUnit || '').toLowerCase().includes(query)),
          );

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
        handleOpenAdd,
        handleOpenEdit,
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
