export type SettingsTabType = "locations" | "conditions";

export interface AssetInventorySettingsProps {
  onBack: () => void;
  canManage?: boolean;
}
