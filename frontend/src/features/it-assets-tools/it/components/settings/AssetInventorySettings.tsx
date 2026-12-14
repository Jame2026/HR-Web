import { AssetSettingsImport } from "../shared/AssetSettingsImport";
import { mapNamedAssetSetting } from "../shared/assetImportHelpers";
import { useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import React, { memo, useEffect } from 'react';
import { AssetApprovalSettings } from './AssetApprovalSettings';
import { AssetStatusSettings } from './AssetStatusSettings';
import type { AssetInventorySettingsProps, CategorySettingsSection, SettingsTabType } from './types';
import { useInventorySettings } from './useInventorySettings';
import { InventorySettingsTable } from './InventorySettingsTable';
import { InventorySettingsModal } from './InventorySettingsModal';
import { AssetSectionAction, AssetSectionHeader } from "../shared/AssetSectionHeader";

export type { AssetInventorySettingsProps };

const settingLabels = {
    locations: { title: 'Asset Location', add: 'Create Location' },
    conditions: { title: 'Asset Condition', add: 'Create Condition' },
    purposes: { title: 'Use For', add: 'Create Use For' },
    brands: { title: 'Asset Brand', add: 'Create Brand' },
    'status-types': { title: 'Change Status Type', add: 'Create Change Status Type' },
};

const SETTINGS_TABS = [
    ['business-units', 'Business Unit (BU)'],
    ['locations', 'Locations'],
    ['conditions', 'Condition'],
    ['asset-statuses', 'Asset Status'],
    ['purposes', 'Use For'],
    ['brands', 'Brand'],
    ['status-types', 'Change Status Type'],
    ['category', 'Category'],
    ['types', 'Category Type'],
    ['tagging', 'Tagging'],
    ['approvers', 'Approvers'],
] as const;
const BRANCH_SCOPED_TABS = new Set(['locations', 'approvers']);
const INVENTORY_TABS = new Set(['locations', 'conditions', 'purposes', 'brands', 'status-types']);

export const AssetInventorySettings: React.FC<AssetInventorySettingsProps> = memo(function AssetInventorySettings({
    onBack,
    canManage = true,
    branchId,
    initialSection,
    businessUnitSettings,
    renderCategorySettings,
    onStatusChanged,
}) {
    const [params, setParams] = useSearchParams();
    type Section = CategorySettingsSection | SettingsTabType | "approvers" | "business-units" | "asset-statuses";
    const visibleTabs = SETTINGS_TABS.filter(([key]) =>
        key === "business-units" ? Boolean(businessUnitSettings) : !BRANCH_SCOPED_TABS.has(key) || Boolean(branchId),
    );
    // The open sub-tab lives in the URL (section=…) so refresh, Back and shared links keep it.
    const urlSection = visibleTabs.find(([key]) => key === params.get("section"))?.[0] as Section | undefined;
    const resolvedSection = urlSection ?? initialSection ?? (businessUnitSettings ? "business-units" : branchId ? "locations" : "conditions");
    const section: Section = resolvedSection;
    const setSection = (key: Section) =>
        setParams((current) => {
            const next = new URLSearchParams(current);
            next.set("section", key);
            next.delete("detail");
            next.delete("form");
            return next;
        });
    const $ui = useAppUiText();
    const {
        activeTab, handleTabChange, searchQuery, setSearchQuery, statusFilter, setStatusFilter,
        isModalOpen, setIsModalOpen, formName, setFormName,
        formRemark, setFormRemark, formBranchId, setFormBranchId, branchOptions, handleOpenAdd, handleOpenEdit, handleDelete, importSettings,
        settingItems, handleSave, currentItems, loading, saving, loadError, reload, ready, canManageLocations,
    } = useInventorySettings(
        canManage,
        INVENTORY_TABS.has(resolvedSection)
            ? (resolvedSection as SettingsTabType)
            : branchId ? 'locations' : 'conditions',
        branchId,
    );
    // Keep the inventory list in step when the section changes through the URL (e.g. browser Back).
    useEffect(() => {
        if (INVENTORY_TABS.has(section) && activeTab !== section) handleTabChange(section as SettingsTabType);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [section]);

    return (
        <div className="space-y-4 select-none">
            {/* Top Setting Header */}
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui('Setting')}</h1>
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-input bg-muted hover:bg-slate-200 text-foreground text-xs font-medium transition-all cursor-pointer shadow-none"
                >
                    <i className="ri-arrow-left-line text-xs" />
                    <span>{$ui('Back')}</span>
                </button>
            </div>

            <nav aria-label={$ui('Setting')} className="asset-settings-tabs flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border text-xs font-medium">
                {visibleTabs.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => {
                            if (INVENTORY_TABS.has(key) && !handleTabChange(key as SettingsTabType)) return;
                            setSection(key);
                            setIsModalOpen(false);
                        }}
                        aria-current={section === key ? 'page' : undefined}
                        className={`-mb-px border-b-2 pb-2 cursor-pointer transition-colors ${section === key ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
                    >
                        {$ui(label)}
                    </button>
                ))}
            </nav>

            {section === 'asset-statuses' ? <AssetStatusSettings canManage={canManage} onChanged={onStatusChanged} /> : section === 'business-units' ? businessUnitSettings : section === 'category' || section === 'types' || section === 'tagging' ? (
                renderCategorySettings(section)
            ) : section === 'approvers' ? (
                branchId ? (
                    <AssetApprovalSettings key={branchId} branchId={branchId} />
                ) : (
                    <p className="text-sm text-muted-foreground">
                        {$ui('Select a business unit to configure approvers.')}
                    </p>
                )
            ) : (
                <>
                    {/* Section Header: LOCATION INFO / CONDITION INFO */}
                    <AssetSectionHeader
                        title={$ui(settingLabels[activeTab].title)}
                        action={canManage && (activeTab !== 'locations' || canManageLocations) && (
                            <AssetSectionAction
                                label={$ui(settingLabels[activeTab].add)}
                                onClick={handleOpenAdd}
                                disabled={!ready || saving}
                            />
                        )}
                    />

                    {loading && (
                        <p role="status" className="text-xs text-muted-foreground">
                            {$ui('Loading...')}
                        </p>
                    )}
                    {canManage && activeTab === 'locations' && !canManageLocations && (
                        <p className="text-xs text-muted-foreground">
                            {$ui('Site changes require business unit management access.')}
                        </p>
                    )}
                    {loadError && (
                        <div role="alert" className="flex items-center gap-2 text-xs text-destructive">
                            {$ui('Failed to load asset settings.')}
                            <button type="button" onClick={() => void reload()} className="underline">
                                {$ui('Retry')}
                            </button>
                        </div>
                    )}
                    {/* Table */}
                    <InventorySettingsTable
                        key={`table-${activeTab}`}
                        saving={saving}
                        items={currentItems}
                        activeTab={activeTab}
                        canManage={canManage && (activeTab !== 'locations' || canManageLocations)}
                        ready={ready}
                        onEdit={handleOpenEdit}
                        onDelete={handleDelete}
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        statusFilter={statusFilter}
                        onStatusChange={setStatusFilter}
                        importControl={
                            canManage && activeTab !== 'locations' ? (
                                <AssetSettingsImport
                                    key={`import-${activeTab}`}
                                    current={settingItems}
                                    columns="Name, Remark, Status"
                                    mapRow={mapNamedAssetSetting}
                                    onSave={importSettings}
                                    disabled={!ready || saving}
                                />
                            ) : undefined
                        }
                    />

                    {/* Add / Edit Modal */}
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
                </>
            )}
        </div>
    );
});
