import { createContext, useContext } from 'react';

/** Shared "All Business Units" choice for the asset pages (see useITData). */
export type AssetBuScope = {
    /** True while the pages show every business unit. */
    allBranches: boolean;
    setAllBranches: (value: boolean) => void;
    /** Only super admins can pick "All Business Units". */
    canViewAll: boolean;
};

export const AssetBuScopeContext = createContext<AssetBuScope | null>(null);

export const useAssetBuScope = () => useContext(AssetBuScopeContext);
