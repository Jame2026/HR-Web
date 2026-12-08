import { AssetRequestStatus } from './assetRequestEnums';
import type { ITAsset } from './types';
import type { AssetWorkflowRequest } from './components/assignments/workflowTypes';
import { ALL_ASSET_DATES } from './inventoryFilters';


export function inventoryRequestForAsset(asset: ITAsset, rows: AssetWorkflowRequest[]) {
    return rows
        .filter((row) => row.asset_id === asset.id || row.inventory_ids?.includes(asset.id))
        .sort((a, b) => (b.history?.at(-1)?.at || '').localeCompare(a.history?.at(-1)?.at || ''))[0];
}
