export type SettingsTabType = 'locations' | 'conditions' | 'purposes';

export interface AssetInventorySettingsProps {
    onBack: () => void;
    canManage?: boolean;
    branchId?: string | null;
}
