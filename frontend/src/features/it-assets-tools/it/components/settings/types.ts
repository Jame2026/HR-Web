import type { ReactNode } from "react";

export type CategorySettingsSection = "category" | "types" | "tagging";

export type SettingsTabType = 'locations' | 'conditions' | 'purposes' | 'brands';

export interface AssetInventorySettingsProps {
    initialSection?: CategorySettingsSection;
    renderCategorySettings: (section: CategorySettingsSection) => ReactNode;
    businessUnitSettings?: ReactNode;
    onBack: () => void;
    canManage?: boolean;
    branchId?: string | null;
}
