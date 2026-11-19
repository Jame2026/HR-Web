import type { ITAsset, ITTabType } from "../../types";

export interface AssetCategoryFormData {
  name: string;
  type: string;
  manageQuantity: boolean;
  allowRequest: boolean;
  trackSerialNumber: boolean;
  trackWarranty: boolean;
  trackTagging: boolean;
  tag: string;
  serialNumber?: string;
  sellerName?: string;
  invoiceRef?: string;
  serialNumbersList?: string[];
  imageUrl?: string | null;
  attachments?: Array<{ name: string; url: string; size?: number; type?: string }>;
}

export interface AssetSettingData {
  propertyOf: string;
  taggingMode: "Manual" | "Auto";
  prefix: string;
  sequenceNumber: string;
  categoryTags: Record<string, string>;
}

export const CATEGORY_TYPES = [
  "Electronic Hardware",
  "Office Supply",
  "Furniture",
  "Vehicle & Fleet",
  "Network & Infrastructure",
  "Tools & Machinery",
  "Stationery",
  "Other",
];

export type SubTabType = "category" | "setting";

import type { AssetCategoryCardConfig } from "../../constants";

export interface AssetCategoriesTabContentProps {
  categories: AssetCategoryCardConfig[];
  onSaveCategories: (categories: AssetCategoryCardConfig[]) => Promise<boolean>;
  assets: ITAsset[];
  canManage: boolean;
  onSelectCategory: (categoryName: string) => void;
  onOpenAssetModalForCategory: (categoryName: string) => void;
  onSelectTab?: (tab: ITTabType) => void;
}
