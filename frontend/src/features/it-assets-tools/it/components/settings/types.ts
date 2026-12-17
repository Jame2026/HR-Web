import type { ReactNode } from "react";

export type CategorySettingsSection = "category" | "types" | "tagging";

export type SettingsTabType = 'locations' | 'conditions' | 'purposes' | 'brands' | 'status-types';

export interface AssetInventorySettingsProps {
    initialSection?: CategorySettingsSection;
    renderCategorySettings: (section: CategorySettingsSection) => ReactNode;
    businessUnitSettings?: ReactNode;
    onBack: () => void;
    canManage?: boolean;
    canManageShared: boolean;
    branchId?: string | null;
    onStatusChanged?: () => void | Promise<void>;
}
