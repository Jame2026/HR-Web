import type { Branch, ITAsset, ITTabType } from "../../types";

export interface AssetsFilterBarProps {
  assetSearch: string;
  setAssetSearch: (query: string) => void;
  assetTypeFilter: string;
  setAssetTypeFilter: (type: string) => void;
  assetStatusFilter: string;
  setAssetStatusFilter: (status: string) => void;
  assetConditionFilter?: string;
  setAssetConditionFilter?: (condition: string) => void;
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
  onExport?: (format: "csv" | "excel" | "json") => void;
  onImport?: () => void;
  assets?: ITAsset[];
  onSelectTab?: (tab: ITTabType) => void;
}
