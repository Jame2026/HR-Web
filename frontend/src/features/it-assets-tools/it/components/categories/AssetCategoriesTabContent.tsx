import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { memo, useState } from "react";
import type { AssetCategoriesTabContentProps } from "./types";
import { CreateAssetCategoryModal } from "./CreateAssetCategoryModal";
import { AssetSettingView } from "./AssetSettingView";
import { AssetCategoryCardItem } from "./tab/AssetCategoryCardItem";
import { AssetCategoryFilterBar } from "./tab/AssetCategoryFilterBar";
import { AssetCategoryHeaderActions } from "./tab/AssetCategoryHeaderActions";
import { AssetCategorySubTabs } from "./tab/AssetCategorySubTabs";
import { useAssetCategories } from "./tab/useAssetCategories";
import { useAssetCategoryTypes } from "./settings/useAssetCategoryTypes";
import { CategoryTypesSettings } from "./settings/CategoryTypesSettings";
import { AssetCategoryDetailsModal } from "./AssetCategoryDetailsModal";

export type { AssetCategoriesTabContentProps };

export const AssetCategoriesTabContent: React.FC<AssetCategoriesTabContentProps> = memo(
    function AssetCategoriesTabContent({
        assets,
        categories,
        onSaveCategories,
        canManage,
        onSelectCategory,
        onOpenAssetModalForCategory,
    }) {
        const $ui = useAppUiText();
        const [showTypeSettings, setShowTypeSettings] = useState(false);
        const [detailId, setDetailId] = useState<string | null>(null);
        const typeOptions = useAssetCategoryTypes(canManage);
        const {
            subTab,
            subTabDirection,
            handleSelectSubTab,
            categoriesList,
            saveCategories,
            handleCreateOrUpdateCategory,
            handleDeleteCategory,
            searchQuery,
            setSearchQuery,
            featureFilter,
            setFeatureFilter,
            statusFilter,
            setStatusFilter,
            activeMenuId,
            setActiveMenuId,
            showCategoryDropdown,
            setShowCategoryDropdown,
            showCategoryModal,
            setShowCategoryModal,
            editingCategory,
            setEditingCategory,
            filteredCards,
        } = useAssetCategories({ assets, categoriesList: categories, onSaveCategories, canManage });
        const detailCategory = filteredCards.find((card) => card.id === detailId);

        if (showTypeSettings)
            return (
                <CategoryTypesSettings
                    key={typeOptions.branchId}
                    types={typeOptions.types}
                    canManage={canManage}
                    loading={typeOptions.loading}
                    saving={typeOptions.saving}
                    error={typeOptions.error}
                    ready={typeOptions.ready}
                    onReload={typeOptions.reload}
                    onSave={typeOptions.save}
                    onBack={() => setShowTypeSettings(false)}
                />
            );

        return (
            <div
                className="space-y-4"
                onClick={() => {
                    if (activeMenuId) setActiveMenuId(null);
                    if (showCategoryDropdown) setShowCategoryDropdown(false);
                }}
            >
                {/* Sub Navigation Tabs */}
                <AssetCategorySubTabs subTab={subTab} onSelectSubTab={handleSelectSubTab} />

                {/* Animated SubTab Presentation Container */}
                <div
                    key={subTab}
                    className={`w-full ${subTabDirection === "next" ? "animate-cover-next" : "animate-cover-prev"}`}
                >
                    {subTab === "category" ? (
                        <div className="space-y-4">
                            <AssetCategoryHeaderActions
                                canManage={canManage}
                                showCategoryDropdown={showCategoryDropdown}
                                setShowCategoryDropdown={setShowCategoryDropdown}
                                onOpenCreateCategory={() => {
                                    setShowCategoryDropdown(false);
                                    void typeOptions.reload();
                                    setEditingCategory(null);
                                    setShowCategoryModal(true);
                                }}
                                onOpenRegisterAsset={() => {
                                    setShowCategoryDropdown(false);
                                    onOpenAssetModalForCategory("");
                                }}
                                onOpenTypeSettings={() => {
                                    setShowCategoryDropdown(false);
                                    void typeOptions.reload();
                                    setShowTypeSettings(true);
                                }}
                            />

                            <AssetCategoryFilterBar
                                searchQuery={searchQuery}
                                setSearchQuery={setSearchQuery}
                                featureFilter={featureFilter}
                                setFeatureFilter={setFeatureFilter}
                                statusFilter={statusFilter}
                                setStatusFilter={setStatusFilter}
                            />

                            {/* Grid of Asset Category Cards */}
                            <div className="asset-category-grid pt-1">
                                {filteredCards.map((card) => (
                                    <AssetCategoryCardItem
                                        key={card.id}
                                        card={card}
                                        canManage={canManage}
                                        activeMenuId={activeMenuId}
                                        setActiveMenuId={setActiveMenuId}
                                        onSelectCategory={onSelectCategory}
                                        onViewCategory={setDetailId}
                                        onOpenAssetModalForCategory={onOpenAssetModalForCategory}
                                        onEditCategory={(c) => {
                                            void typeOptions.reload();
                                            setEditingCategory(c);
                                            setShowCategoryModal(true);
                                        }}
                                        onDeleteCategory={handleDeleteCategory}
                                    />
                                ))}
                            </div>
                        </div>
                    ) : (
                        <AssetSettingView
                            key={typeOptions.branchId}
                            branchId={typeOptions.branchId}
                            canManage={canManage}
                            categories={categoriesList}
                            onUpdateCategoryTags={(tagsMap, tagging) => {
                                const updated = categoriesList.map((c) => ({
                                    ...c,
                                    tag: tagsMap[c.id] !== undefined ? tagsMap[c.id] : c.tag,
                                }));
                                return saveCategories(updated, tagging);
                            }}
                        />
                    )}
                </div>

                {detailCategory && (
                    <AssetCategoryDetailsModal category={detailCategory} onClose={() => setDetailId(null)} />
                )}
                {/* Modal for Creating / Editing Asset Category */}
                <CreateAssetCategoryModal
                    categoryTypes={typeOptions.types}
                    loadingTypes={!typeOptions.ready && !typeOptions.error}
                    typesError={typeOptions.error}
                    onReloadTypes={typeOptions.reload}
                    isOpen={showCategoryModal}
                    onClose={() => {
                        setShowCategoryModal(false);
                        setEditingCategory(null);
                    }}
                    onSave={handleCreateOrUpdateCategory}
                    initialData={editingCategory}
                />
            </div>
        );
    },
);
