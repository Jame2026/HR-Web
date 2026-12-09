import { useState, type ReactNode } from 'react';
import { useUiText } from '@/hooks/useUiText';
import { useInventorySettings } from '../settings/useInventorySettings';
import { InventorySettingsTable } from '../settings/InventorySettingsTable';
import { InventorySettingsModal } from '../settings/InventorySettingsModal';
import { AssetSectionAction, AssetSectionHeader } from '../shared/AssetSectionHeader';
import { AssetSettingsImport } from '../shared/AssetSettingsImport';
import { mapNamedAssetSetting } from '../shared/assetImportHelpers';

/**
 * "Change Status Setting" for asset movements (opened from the ⋯ menu next to Change Status),
 * mirroring the employee Change Status Setting page. Same data as Assets → Settings → Change Status Type.
 */
type Section = 'status-types' | 'business-units' | 'locations';

export function AssetStatusSettingsPage({ canManage, businessUnitSettings, onBack }: {
    canManage: boolean;
    /** Same Business Unit settings as Assets → Settings (only for users who can manage BUs). */
    businessUnitSettings?: ReactNode;
    onBack: () => void;
}) {
    const $ui = useUiText();
    const {
        activeTab, searchQuery, setSearchQuery, statusFilter, setStatusFilter,
        isModalOpen, setIsModalOpen, formName, setFormName, formRemark, setFormRemark, formBranchId, setFormBranchId, branchOptions,
        handleOpenAdd, handleOpenEdit, handleDelete, importSettings, settingItems, handleSave,
        currentItems, loading, saving, loadError, reload, ready, handleTabChange, canManageLocations,
    } = useInventorySettings(canManage, 'status-types');
    const [section, setSection] = useState<Section>('status-types');
    const tabs: Array<[Section, string]> = [
        ['status-types', 'Change Status Type'],
        ...(businessUnitSettings ? [['business-units', 'Business Unit'] as [Section, string]] : []),
        ['locations', 'Physical Location'],
    ];
    const openSection = (next: Section) => {
        if (next !== 'business-units' && !handleTabChange(next)) return;
        setSection(next);
        setIsModalOpen(false);
    };
    const listCanManage = canManage && (activeTab !== 'locations' || canManageLocations);
    const labels = activeTab === 'locations'
        ? { title: 'Physical Location Info', add: 'Add Physical Location' }
        : { title: 'Change Status Type Info', add: 'Add Change Status Type' };

    return (
        <div className="asset-page-enter space-y-4 select-none">
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-xl font-normal tracking-tight text-foreground">{$ui('Change Status Setting')}</h1>
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 rounded-sm border border-input bg-muted px-3 py-1.5 text-xs font-medium text-foreground hover:bg-slate-200"
                >
                    <i className="ri-arrow-left-line text-xs" aria-hidden="true" />
                    <span>{$ui('Back')}</span>
                </button>
            </div>

            <nav aria-label={$ui('Change Status Setting')} className="asset-settings-tabs flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border text-xs font-medium">
                {tabs.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => openSection(key)}
                        aria-current={section === key ? 'page' : undefined}
                        className={`-mb-px cursor-pointer border-b-2 pb-2 transition-colors ${section === key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    >
                        {$ui(label)}
                    </button>
                ))}
            </nav>

            {section === 'business-units' ? businessUnitSettings : <>
            <AssetSectionHeader
                title={$ui(labels.title)}
                action={listCanManage && (
                    <AssetSectionAction label={$ui(labels.add)} onClick={handleOpenAdd} disabled={!ready || saving} />
                )}
            />
            {canManage && activeTab === 'locations' && !canManageLocations && (
                <p className="text-xs text-muted-foreground">{$ui('Site changes require business unit management access.')}</p>
            )}
            {loading && <p role="status" className="text-xs text-muted-foreground">{$ui('Loading...')}</p>}
            {loadError && (
                <div role="alert" className="flex items-center gap-2 text-xs text-destructive">
                    {$ui('Failed to load asset settings.')}
                    <button type="button" onClick={() => void reload()} className="underline">{$ui('Retry')}</button>
                </div>
            )}
            <InventorySettingsTable
                saving={saving}
                items={currentItems}
                activeTab={activeTab}
                canManage={listCanManage}
                ready={ready}
                onEdit={handleOpenEdit}
                onDelete={handleDelete}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                statusFilter={statusFilter}
                onStatusChange={setStatusFilter}
                importControl={canManage && activeTab !== 'locations' ? (
                    <AssetSettingsImport
                        current={settingItems}
                        columns="Name, Remark, Status"
                        mapRow={mapNamedAssetSetting}
                        onSave={importSettings}
                        disabled={!ready || saving}
                    />
                ) : undefined}
            />
            <InventorySettingsModal
                isOpen={isModalOpen}
                activeTab={activeTab}
                formName={formName}
                setFormName={setFormName}
                formRemark={formRemark}
                setFormRemark={setFormRemark}
                formBranchId={formBranchId}
                setFormBranchId={setFormBranchId}
                branchOptions={branchOptions}
                onSave={handleSave}
                saving={saving}
                onClose={() => setIsModalOpen(false)}
            />
            </>}
        </div>
    );
}
