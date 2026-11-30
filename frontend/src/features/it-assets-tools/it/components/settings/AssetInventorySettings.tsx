import { AssetSettingsImport, mapNamedAssetSetting } from "../shared/AssetSettingsImport";
import { useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from '@/hooks/useUiText';
import React, { memo, useState } from 'react';
import { AssetApprovalSettings } from './AssetApprovalSettings';
import type { AssetInventorySettingsProps, CategorySettingsSection, SettingsTabType } from './types';
import { useInventorySettings } from './useInventorySettings';
import { InventorySettingsTable } from './InventorySettingsTable';
import { InventorySettingsModal } from './InventorySettingsModal';

export type { AssetInventorySettingsProps };

const settingLabels = {
    locations: { title: 'LOCATION INFO', add: 'Add Location' },
    conditions: { title: 'CONDITION INFO', add: 'Add Condition' },
    purposes: { title: 'Use For', add: 'Add Use For' },
    brands: { title: 'Brand', add: 'Add Brand' },
};

const SETTINGS_TABS = [
    ['business-units', 'Business Unit (BU)'],
    ['locations', 'Locations'],
    ['conditions', 'Condition'],
    ['purposes', 'Use For'],
    ['brands', 'Brand'],
    ['category', 'Category'],
    ['types', 'Category Type'],
    ['tagging', 'Tagging'],
    ['approvers', 'Approvers'],
] as const;
const BRANCH_SCOPED_TABS = new Set(['locations', 'tagging', 'approvers']);
const INVENTORY_TABS = new Set(['locations', 'conditions', 'purposes', 'brands']);

export const AssetInventorySettings: React.FC<AssetInventorySettingsProps> = memo(function AssetInventorySettings({
    onBack,
    canManage = true,
    branchId,
    initialSection,
    businessUnitSettings,
    renderCategorySettings,
}) {
    const [params, setParams] = useSearchParams();
    const resolvedSection = initialSection ?? (branchId ? "locations" : businessUnitSettings ? "business-units" : "conditions");
    const [section, setSection] = useState<CategorySettingsSection | SettingsTabType | "approvers" | "business-units">(resolvedSection);
    const $ui = useAppUiText();
    const {
        activeTab, handleTabChange, searchQuery, setSearchQuery, statusFilter, setStatusFilter,
        isModalOpen, setIsModalOpen, formName, setFormName,
        formRemark, setFormRemark, handleOpenAdd, handleOpenEdit, handleDelete, importSettings,
        settingItems, handleSave, currentItems, loading, saving, loadError, reload, ready, canManageLocations,
    } = useInventorySettings(
        canManage,
        INVENTORY_TABS.has(resolvedSection)
            ? (resolvedSection as SettingsTabType)
            : branchId ? 'locations' : 'conditions',
    );

    return (
        <div className="space-y-4 select-none">
            {/* Top Setting Header */}
            <div className="flex items-center justify-between gap-4">
                <h1 className="text-xl font-normal text-foreground tracking-tight">{$ui('Setting')}</h1>
                <button
                    type="button"
                    onClick={onBack}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm border border-input bg-muted hover:bg-slate-200 text-foreground text-xs font-medium transition-all cursor-pointer shadow-none"
                >
                    <i className="ri-arrow-left-line text-xs" />
                    <span>{$ui('Back')}</span>
                </button>
            </div>

            <nav aria-label={$ui('Setting')} className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-border text-xs font-medium">
                {SETTINGS_TABS.filter(([key]) =>
                    key === "business-units" ? Boolean(businessUnitSettings) : !BRANCH_SCOPED_TABS.has(key) || Boolean(branchId),
                ).map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => {
                            if (INVENTORY_TABS.has(key) && !handleTabChange(key as SettingsTabType)) return;
                            setSection(key);
                            if (params.has("detail")) setParams((current) => {
                                const next = new URLSearchParams(current);
                                next.delete("detail");
                                return next;
                            }, { replace: true });
                            setIsModalOpen(false);
                        }}
                        aria-current={section === key ? 'page' : undefined}
                        className={`pb-2 cursor-pointer ${section === key ? 'border-b-2 border-primary text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                    >
                        {$ui(label)}
                    </button>
                ))}
            </nav>

            {section === 'business-units' ? businessUnitSettings : section === 'category' || section === 'types' || section === 'tagging' ? (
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
                    <div className="flex items-center justify-between pt-2">
                        <h2 className="text-xs font-medium text-primary tracking-normal">
                            {$ui(settingLabels[activeTab].title)}
                        </h2>
                        {canManage && (activeTab !== 'locations' || canManageLocations) && (
                            <button
                                type="button"
                                onClick={handleOpenAdd}
                                disabled={!ready || saving}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer"
                            >
                                <i className="ri-add-circle-line text-xs" />
                                <span>{$ui(settingLabels[activeTab].add)}</span>
                            </button>
                        )}
                    </div>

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
                        onSave={handleSave}
                        saving={saving}
                        onClose={() => setIsModalOpen(false)}
                    />
                </>
            )}
        </div>
    );
});
