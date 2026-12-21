import type { Branch, ITAsset, AssetStatusDefinition } from "../../types";

export interface AssetsFilterBarProps {
    canManage?: boolean;
    assetSearch: string;
    setAssetSearch: (query: string) => void;
    assetTypeFilter: string;
    setAssetTypeFilter: (type: string) => void;
    assetStatusFilter: string;
    setAssetStatusFilter: (status: string) => void;
    assetConditionFilter?: string;
    setAssetConditionFilter?: (condition: string) => void;
    /** Super admins may pick "All Business Units" (value 'all'). */
    canViewAllBranches?: boolean;
    assetBranchFilter: string;
    setAssetBranchFilter: (branch: string) => void;
    dateRangeLabel?: string;
    setDateRangeLabel?: (label: string) => void;
    assetViewMode: "table" | "cards";
    setAssetViewMode: (mode: "table" | "cards") => void;
    branches: Branch[];
    selectedAssetIds?: string[];
    onSelectAll?: () => void;
    onClearSelection?: () => void;
    onBulkDelete?: () => void;
    onExport?: (format: "pdf" | "excel" | "json") => void;
    onImport?: () => void;
    assets?: ITAsset[];
    categoryNames?: string[];
    statusDefinitions?: AssetStatusDefinition[];
}
