import type { ReactNode } from "react";

export type CategorySettingsSection = "category" | "types" | "tagging";

export type SettingsTabType = 'locations' | 'conditions' | 'purposes' | 'brands';

export interface AssetInventorySettingsProps {
    initialSection?: CategorySettingsSection;
    renderCategorySettings: (section: CategorySettingsSection, selectSection: (section: CategorySettingsSection) => void) => ReactNode;
    businessUnitSettings?: ReactNode;
    onBack: () => void;
    canManage?: boolean;
    branchId?: string | null;
}
