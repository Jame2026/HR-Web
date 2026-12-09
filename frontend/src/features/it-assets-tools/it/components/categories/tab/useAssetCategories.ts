import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from '@/i18n/ui-text';
import { useState, useMemo, useRef } from 'react';
import type { ITAsset } from '../../../types';
import { type AssetCategoryCardConfig } from '../../../constants';
import type { AssetCategoryFormData } from '../CreateAssetCategoryModal';
import type { CategoryCardWithMetrics } from './AssetCategoryTableRow';
import type { SubTabType, AssetTaggingUpdate } from '../types';
import { categoryMetrics } from './categoryMetrics';
import { assetCategoryId } from './assetCategoryMembership';

interface UseAssetCategoriesProps {
    assets: ITAsset[];
    categoriesList: AssetCategoryCardConfig[];
    onSaveCategories: (categories: AssetCategoryCardConfig[], tagging?: AssetTaggingUpdate) => Promise<boolean>;
    canManage: boolean;
}

export function useAssetCategories({ assets, categoriesList, onSaveCategories, canManage }: UseAssetCategoriesProps) {
    const [subTab, setSubTab] = useState<SubTabType>('category');
    const [subTabDirection, setSubTabDirection] = useState<'next' | 'prev'>('next');

    const handleSelectSubTab = (newSubTab: SubTabType) => {
        setSubTabDirection(newSubTab === 'setting' ? 'next' : 'prev');
        setSubTab(newSubTab);
    };

    const [searchQuery, setSearchQuery] = useState('');
    const [featureFilter, setFeatureFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');

    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState<AssetCategoryCardConfig | null>(null);

    const saveCategories = async (newList: AssetCategoryCardConfig[], tagging?: AssetTaggingUpdate) => {
        if (!canManage) return false;
        return onSaveCategories(newList, tagging);
    };

    const handleCreateOrUpdateCategory = async (data: AssetCategoryFormData) => {
        const badges: string[] = [];
        if (data.trackSerialNumber) badges.push('Track Serial Number');
        if (data.trackWarranty) badges.push('Track Warranty');
        if (data.trackTagging) badges.push('Track Tagging');
        if (data.allowRequest) badges.push('Allow Request');
        if (data.manageQuantity) badges.push('Manage Quantity');

        if (editingCategory) {
            const updated = categoriesList.map((c) =>
                c.id === editingCategory.id
                    ? {
                          ...c,
                          name: data.name,
                          color: data.color,
                          subType: data.type,
                          tag: data.tag,
                          manageQuantity: data.manageQuantity,
                          allowRequest: data.allowRequest,
                          trackSerialNumber: data.trackSerialNumber,
                          trackWarranty: data.trackWarranty,
                          trackTagging: data.trackTagging,
                          serialNumbersList: data.serialNumbersList,
                          imageUrl: data.imageUrl,
                          attachments: data.attachments,
                          trackingBadges: badges,
                      }
                    : c,
            );
            const saved = await saveCategories(updated);
            if (saved) setEditingCategory(null);
            return saved;
        } else {
            const newCat: AssetCategoryCardConfig = {
                id: `cat_${Date.now()}`,
                name: data.name,
                color: data.color,
                subType: data.type,
                tag: data.tag,
                manageQuantity: data.manageQuantity,
                allowRequest: data.allowRequest,
                trackSerialNumber: data.trackSerialNumber,
                trackWarranty: data.trackWarranty,
                trackTagging: data.trackTagging,
                serialNumbersList: data.serialNumbersList,
                imageUrl: data.imageUrl,
                attachments: data.attachments,
                trackingBadges: badges,
                keywords: [data.name.toLowerCase(), data.type.toLowerCase()],
                status: 'Active',
            };
            return saveCategories([...categoriesList, newCat]);
        }
    };

    const deletionPending = useRef(false);
    const [deletingCategories, setDeletingCategories] = useState(false);
    const handleDeleteCategories = async (ids: string[]) => {
        if (!canManage || !ids.length || deletionPending.current) return false;
        deletionPending.current = true;
        setDeletingCategories(true);
        try {
            const message = ids.length === 1
                ? appUiText('Are you sure you want to remove this asset category?')
                : appUiText('Remove {{value0}} selected asset categories?', { value0: ids.length });
            if (!await confirmAction(message)) return false;
            const selected = new Set(ids);
            return await saveCategories(categoriesList.filter((category) => !selected.has(category.id)));
        } finally {
            deletionPending.current = false;
            setDeletingCategories(false);
        }
    };

    const categoryCardsWithMetrics: CategoryCardWithMetrics[] = useMemo(() => {
        return categoriesList.map((cfg) => {
            const matchedAssets = assets.filter((asset) => assetCategoryId(asset, categoriesList) === cfg.id);

            return { ...cfg, metrics: categoryMetrics(matchedAssets) };
        });
    }, [categoriesList, assets]);

    const filteredCards = useMemo(() => {
        return categoryCardsWithMetrics.filter((c) => {
            if (searchQuery.trim()) {
                const q = searchQuery.toLowerCase().trim();
                const matchName = c.name.toLowerCase().includes(q);
                const matchType = c.subType.toLowerCase().includes(q);
                const matchTag = (c.tag || '').toLowerCase().includes(q);
                const matchBadges = c.trackingBadges?.some((b) => b.toLowerCase().includes(q));
                if (!matchName && !matchType && !matchTag && !matchBadges) return false;
            }

            if (featureFilter !== 'All') {
                const keys = {
                    'Track Serial Number': 'trackSerialNumber',
                    'Track Warranty': 'trackWarranty',
                    'Track Tagging': 'trackTagging',
                    'Allow Request': 'allowRequest',
                    'Manage Quantity': 'manageQuantity',
                } as const;
                const key = keys[featureFilter as keyof typeof keys];
                if (key && !(c[key] ?? c.trackingBadges?.includes(featureFilter))) return false;
            }

            if (statusFilter !== 'All') {
                const currentStatus = c.status || 'Active';
                if (currentStatus !== statusFilter) return false;
            }

            return true;
        });
    }, [categoryCardsWithMetrics, searchQuery, featureFilter, statusFilter]);

    return {
        subTab,
        subTabDirection,
        handleSelectSubTab,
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
    };
}
