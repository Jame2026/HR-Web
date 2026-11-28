import { AssetSettingsImport, mapNamedAssetSetting } from "../shared/AssetSettingsImport";
import { useSearchParams } from "react-router-dom";
import { AssetSearchClear } from '@/features/it-assets-tools/it/components/shared/AssetSearchClear';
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

export const AssetInventorySettings: React.FC<AssetInventorySettingsProps> = memo(function AssetInventorySettings({
    onBack,
    canManage = true,
    branchId,
    initialSection,
    businessUnitSettings,
    renderCategorySettings,
}) {
    const [params, setParams] = useSearchParams();
    const [section, setSection] = useState<CategorySettingsSection | SettingsTabType | "approvers" | "business-units">(initialSection ?? (branchId || !businessUnitSettings ? "locations" : "business-units"));
    const $ui = useAppUiText();
    const {
        activeTab,
        handleTabChange,
        searchQuery,
        setSearchQuery,
        statusFilter,
        setStatusFilter,
        showStatusMenu,
        setShowStatusMenu,
        isModalOpen,
        setIsModalOpen,
        formName,
        setFormName,
        formRemark,
        setFormRemark,
        handleOpenAdd,
        handleOpenEdit,
        handleDelete,
        importSettings,
        settingItems,
        handleSave,
        currentItems,
        loading,
        saving,
        loadError,
        reload,
        ready,
        canManageLocations,
    } = useInventorySettings(canManage);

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
                {([
                    ['business-units', 'Business Unit (BU)'],
                    ['locations', 'Locations'],
                    ['conditions', 'Condition'],
                    ['purposes', 'Use For'],
                    ['brands', 'Brand'],
                    ['category', 'Category'],
                    ['types', 'Category Type'],
                    ['tagging', 'Tagging'],
                    ['approvers', 'Approvers'],
                ] as const).filter(([key]) => key === "business-units" ? Boolean(businessUnitSettings) : Boolean(branchId)).map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => {
                            if (key === 'locations' || key === 'conditions' || key === 'purposes' || key === 'brands') {
                                if (!handleTabChange(key)) return;
                            }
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
                renderCategorySettings(section, setSection)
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

                    {/* Filter Toolbar */}
                    <div className="flex items-center gap-3">
                        {/* Status Pill */}
                        <div className="relative shrink-0">
                            <button
                                type="button"
                                aria-expanded={showStatusMenu}
                                onClick={() => setShowStatusMenu((prev) => !prev)}
                                className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-primary/30 bg-white hover:bg-primary/5 text-primary text-xs font-medium transition-all shadow-none cursor-pointer h-7"
                            >
                                <span>{$ui('Status')}</span>
                                <i className="ri-arrow-down-s-line text-xs" />
                            </button>

                            {showStatusMenu && (
                                <div className="absolute left-0 mt-1 w-36 bg-white rounded-md shadow-xl border border-border py-1 z-40 animate-in fade-in zoom-in-95 duration-100 text-xs">
                                    {(['all', 'Active', 'Inactive'] as const).filter(([key]) => key === "business-units" ? Boolean(businessUnitSettings) : Boolean(branchId)).map((st) => (
                                        <button
                                            key={st}
                                            type="button"
                                            onClick={() => {
                                                setStatusFilter(st);
                                                setShowStatusMenu(false);
                                            }}
                                            className={`w-full px-3 py-1.5 text-left flex items-center justify-between font-medium ${
                                                statusFilter === st
                                                    ? 'bg-muted text-primary font-medium'
                                                    : 'text-foreground hover:bg-accent'
                                            }`}
                                        >
                                            <span>{st === 'all' ? $ui('All Statuses') : st}</span>
                                            {statusFilter === st && <i className="ri-check-line text-primary" />}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                        {/* Search */}
                        <div className="flex items-center rounded-sm border border-input focus-within:border-primary bg-white overflow-hidden shadow-none min-w-0 max-w-xs flex-1 transition-colors asset-search h-10">
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={$ui('Search...')}
                                aria-label={$ui('Search')}
                                className="min-w-0 flex-1 px-3 py-1 text-xs text-foreground placeholder-slate-400 focus:outline-none bg-transparent"
                            />
                            {searchQuery && <AssetSearchClear onClear={() => setSearchQuery('')} />}
                            <div className="bg-primary text-primary-foreground px-3 h-full flex items-center justify-center">
                                <i className="ri-search-line text-xs" />
                            </div>
                        </div>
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
                    {canManage && activeTab !== 'locations' && (
                        <AssetSettingsImport key={`import-${activeTab}`} current={settingItems} columns="Name, Remark, Status"
                            mapRow={mapNamedAssetSetting} onSave={importSettings} disabled={!ready || saving} />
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
