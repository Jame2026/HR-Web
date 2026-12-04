import type { ITAsset } from "../../types";

export interface AssetCategoryFormData {
    name: string;
    color?: string;
    type: string;
    manageQuantity: boolean;
    allowRequest: boolean;
    trackSerialNumber: boolean;
    trackWarranty: boolean;
    trackTagging: boolean;
    tag: string;
    serialNumbersList?: string[];
    imageUrl?: string | null;
    attachments?: Array<{ name: string; url: string; size?: number; type?: string }>;
}

export interface AssetSettingData {
    propertyOf: string;
    taggingMode: "Manual" | "Auto";
    prefix: string;
    tagSegment: "Tag" | "None";
    sequenceNumber: string;
    categoryTags: Record<string, string>;
}

export interface AssetCategoryType {
    id: string;
    name: string;
    remark?: string;
    status: "Active" | "Inactive";
}

export interface AssetTaggingUpdate {
    version: string | null;
    settings: Omit<AssetSettingData, "categoryTags">;
}

export type SubTabType = "category" | "setting";

import type { AssetCategoryCardConfig } from "../../constants";

export interface AssetCategoriesTabContentProps {
    branchId?: string | null;
    categories: AssetCategoryCardConfig[];
    onSaveCategories: (categories: AssetCategoryCardConfig[], tagging?: AssetTaggingUpdate) => Promise<boolean>;
    assets: ITAsset[];
    canManage: boolean;
    onSelectCategory: (categoryName: string) => void;
    onOpenAssetModalForCategory: (categoryName: string) => void;
}
