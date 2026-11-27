import type { ITAsset } from '../../../types';

export function categoryMetrics(assets: ITAsset[]) {
    return {
        total: assets.length,
        assigned: assets.filter((asset) => asset.status === 'active' || !!asset.employee_id).length,
        issue: assets.filter((asset) => !asset.employee_id && ['maintenance', 'damaged'].includes(asset.status)).length,
        available: assets.filter((asset) => !asset.employee_id && asset.status === 'inventory').length,
    };
}
