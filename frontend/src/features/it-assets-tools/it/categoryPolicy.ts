import type { AssetCategoryCardConfig } from './constants';
import { assetCategoryId } from './components/categories/tab/assetCategoryMembership';

export function categoryPolicy(categories: AssetCategoryCardConfig[], category: string, type?: string) {
    const id = assetCategoryId({ category, type }, categories);
    const config = categories.find((item) => item.id === id);
    const flag = (key: keyof AssetCategoryCardConfig, badge: string, fallback: boolean) =>
        config
            ? typeof config[key] === 'boolean'
                ? (config[key] as boolean)
                : !!config.trackingBadges?.includes(badge)
            : fallback;
    return {
        serial: flag('trackSerialNumber', 'Track Serial Number', true),
        warranty: flag('trackWarranty', 'Track Warranty', true),
        tagging: flag('trackTagging', 'Track Tagging', true),
        quantity: flag('manageQuantity', 'Manage Quantity', false),
        configured: !!config,
    };
}
