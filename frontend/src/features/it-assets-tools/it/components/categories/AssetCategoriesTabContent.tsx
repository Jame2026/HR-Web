import { AssetSettingsImport } from "../shared/AssetSettingsImport";
import { readAssetImportStatus, readAssetImportText } from "../shared/assetImportHelpers";
import { AssetExportMenu } from "../assets/AssetExportMenu";
import { exportAssetRows } from "../../exportUtils";
import { useAssetDetail } from "../../hooks/useAssetDetail";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { useUiText } from "@/hooks/useUiText";
import React, { memo, useState } from "react";
import type { AssetCategoriesTabContentProps } from "./types";
import { CreateAssetCategoryModal } from "./CreateAssetCategoryModal";
import { AssetSettingView } from "./AssetSettingView";
import { AssetCategoryTableRow } from "./tab/AssetCategoryTableRow";
import { AssetCategoryFilterBar } from "./tab/AssetCategoryFilterBar";
import { AssetCategoryHeaderActions } from "./tab/AssetCategoryHeaderActions";
import type { CategorySettingsSection } from "../settings/types";
import { useAssetCategories } from "./tab/useAssetCategories";
import { useAssetCategoryTypes } from "./settings/useAssetCategoryTypes";
import { CategoryTypesSettings } from "./settings/CategoryTypesSettings";
import { AssetCategoryDetails } from "./AssetCategoryDetails";

export type { AssetCategoriesTabContentProps };

export const AssetCategoriesTabContent: React.FC<AssetCategoriesTabContentProps & { section: CategorySettingsSection }> = memo(
    function AssetCategoriesTabContent({
        branchId = null,
        assets,
        categories,
        onSaveCategories,
        canManage,
        onSelectCategory,
        onOpenAssetModalForCategory,
        section,
    }) {
        const tx = useUiText();
        const [selectedIds, setSelectedIds] = useState<string[]>([]);
        const { id: detailId, open: openDetail, close: closeDetail } = useAssetDetail("category");
        const typeOptions = useAssetCategoryTypes(canManage);
        const {
            categoriesList,
            saveCategories,
            handleCreateOrUpdateCategory,
            handleDeleteCategories,
            deletingCategories,
            searchQuery,
            setSearchQuery,
            featureFilter,
            setFeatureFilter,
            statusFilter,
            setStatusFilter,
            showCategoryModal,
            setShowCategoryModal,
            editingCategory,
            setEditingCategory,
            filteredCards,
            categoryCardsWithMetrics,
        } = useAssetCategories({ assets, categoriesList: categories, onSaveCategories, canManage });
        const detailCategory = categoryCardsWithMetrics.find((card) => card.id === detailId);

        const visibleIds = filteredCards.filter((card) => card.metrics.total === 0).map((card) => card.id);
        const selectedVisibleIds = visibleIds.filter((id) => selectedIds.includes(id));
        const allSelected = visibleIds.length > 0 && selectedVisibleIds.length === visibleIds.length;

        const deleteCategories = async (ids: string[]) => {
            if (await handleDeleteCategories(ids)) {
                setSelectedIds((current) => current.filter((id) => !ids.includes(id)));
            }
        };

        if (section === "types")
            return (
                <CategoryTypesSettings
                    types={typeOptions.types}
                    canManage={canManage}
                    loading={typeOptions.loading}
                    saving={typeOptions.saving}
                    error={typeOptions.error}
                    ready={typeOptions.ready}
                    onReload={typeOptions.reload}
                    onSave={typeOptions.save}
                />
            );

        if (section === "category" && detailCategory) {
            return <AssetCategoryDetails category={detailCategory} onClose={closeDetail} />;
        }

        return (
            <div className="space-y-4">
                {section === "category" ? (
                    <div className="space-y-4">
                        <AssetCategoryHeaderActions
                            canManage={canManage}
                            onOpenCreateCategory={() => {
                                void typeOptions.reload();
                                setEditingCategory(null);
                                setShowCategoryModal(true);
                            }}
                        />

                        <section className="asset-directory" aria-label={tx("Asset Category")}>
                            <div className="asset-directory-toolbar">
                                <AssetCategoryFilterBar
                                    searchQuery={searchQuery}
                                    setSearchQuery={(value) => { setSearchQuery(value); setSelectedIds([]); }}
                                    featureFilter={featureFilter}
                                    setFeatureFilter={(value) => { setFeatureFilter(value); setSelectedIds([]); }}
                                    statusFilter={statusFilter}
                                    setStatusFilter={(value) => { setStatusFilter(value); setSelectedIds([]); }}
                                    actions={
                                        <>
                                            {canManage && selectedVisibleIds.length > 0 && (
                                                <button
                                                    type="button"
                                                    disabled={deletingCategories}
                                                    onClick={() => void deleteCategories(selectedVisibleIds)}
                                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border !border-destructive/40 px-3 text-xs font-medium !text-destructive hover:!bg-destructive/5 disabled:opacity-50"
                                                >
                                                    <i className="ri-delete-bin-line" aria-hidden="true" />
                                                    {tx("Delete Selected ({{value0}})", { value0: selectedVisibleIds.length })}
                                                </button>
                                            )}
                                            {canManage && <AssetSettingsImport current={categoriesList}
                                                columns="Category, Type, Tag, Status, Features" disabled={!typeOptions.ready || deletingCategories}
                                                mapRow={(row) => {
                                                    const name = readAssetImportText(row, "Category");
                                                    const type = readAssetImportText(row, "Type");
                                                    const matchedType = typeOptions.types.find((item) => item.name.toLowerCase() === type.toLowerCase() && item.status === "Active");
                                                    if (!matchedType) throw new Error(tx("Select category type"));
                                                    const badges = readAssetImportText(row, "Features").split(",").map((badge) => badge.trim()).filter(Boolean);
                                                    return {
                                                        id: crypto.randomUUID(),
                                                        name,
                                                        subType: matchedType.name,
                                                        tag: readAssetImportText(row, "Tag"),
                                                        status: readAssetImportStatus(row),
                                                        trackingBadges: badges,
                                                        keywords: [name.toLowerCase(), type.toLowerCase()],
                                                    };
                                                }}
                                                onSave={saveCategories} />}
                                            <AssetExportMenu disabled={!filteredCards.length} onExport={(format) => exportAssetRows(
                                                (selectedVisibleIds.length ? filteredCards.filter((card) => selectedVisibleIds.includes(card.id)) : filteredCards)
                                                    .map((card) => ({
                                                        Category: card.name, Type: card.subType, Tag: card.tag, Status: card.status,
                                                        Features: card.trackingBadges?.join(', '),
                                                        Stock: card.metrics.total, Assigned: card.metrics.assigned, Available: card.metrics.available,
                                                    })),
                                                "asset_categories", format,
                                            )} />
                                        </>
                                    }
                                />
                            </div>
                            <div className="asset-directory-scroll">
                                <table className="asset-directory-table w-full min-w-[760px] text-left">
                                    <thead>
                                        <tr className="border-b border-border">
                                            {canManage && (
                                                <th scope="col" className="w-12 px-4">
                                                    <Checkbox
                                                        checked={allSelected || (selectedVisibleIds.length ? "indeterminate" : false)}
                                                        disabled={!visibleIds.length || deletingCategories}
                                                        onCheckedChange={() => setSelectedIds(allSelected ? [] : visibleIds)}
                                                        aria-label={tx("Select all on this page")}
                                                    />
                                                </th>
                                            )}
                                            <th scope="col" className="px-5">{tx("Category")}</th>
                                            <th scope="col" className="px-4">{tx("Category Type")}</th>
                                            <th scope="col" className="px-4">{tx("Features")}</th>
                                            {["Stock", "Assigned", "Available"].map((label) => (
                                                <th key={label} scope="col" className="px-3 text-center">{tx(label)}</th>
                                            ))}
                                            <th scope="col" className="w-16"><span className="sr-only">{tx("Actions")}</span></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredCards.map((card) => (
                                            <AssetCategoryTableRow
                                                key={card.id}
                                                card={card}
                                                canManage={canManage}
                                                onSelectCategory={onSelectCategory}
                                                onViewCategory={openDetail}
                                                onOpenAssetModalForCategory={onOpenAssetModalForCategory}
                                                onEditCategory={(c) => {
                                                    void typeOptions.reload();
                                                    setEditingCategory(c);
                                                    setShowCategoryModal(true);
                                                }}
                                                selected={selectedVisibleIds.includes(card.id)}
                                                selectionDisabled={deletingCategories}
                                                onToggleSelection={(id) => setSelectedIds((current) =>
                                                    current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
                                                )}
                                                onDeleteCategory={(id) => void deleteCategories([id])}
                                            />
                                        ))}
                                        {filteredCards.length === 0 && (
                                            <tr>
                                                <td colSpan={canManage ? 8 : 7} className="px-5 text-center text-muted-foreground">
                                                    {tx("No records found")}
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    </div>
                ) : (
                    <AssetSettingView
                        key={branchId || "none"}
                        branchId={branchId}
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
