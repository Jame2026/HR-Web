import { ASSET_STATUS_CONFIG } from './constants/assetConstants';
import type { AssetStatusColor, AssetStatusDefinition, ITAsset } from './types';
import type { CSSProperties } from 'react';

type BadgeStyle = { bg: string; text: string; border: string; dot: string; style?: CSSProperties; dotStyle?: CSSProperties };

export const ASSET_STATUS_COLORS = {
    blue: ASSET_STATUS_CONFIG.inventory,
    green: ASSET_STATUS_CONFIG.active,
    amber: ASSET_STATUS_CONFIG.maintenance,
    red: ASSET_STATUS_CONFIG.retired,
    purple: { bg: 'bg-purple-50 dark:bg-purple-950/40', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-200 dark:border-purple-800', dot: 'bg-purple-500' },
    slate: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-200 dark:border-slate-700', dot: 'bg-slate-500' },
} satisfies Record<AssetStatusColor, { bg: string; text: string; border: string; dot: string }>;

export const ASSET_STATUS_HEX = { blue: '#2563eb', green: '#059669', amber: '#d97706', red: '#dc2626', purple: '#9333ea', slate: '#64748b' };

export function assetStatusColorStyle(color: AssetStatusColor): BadgeStyle {
    if (/^#[0-9a-fA-F]{6}$/.test(color)) {
        const rgb = [1, 3, 5].map(offset => parseInt(color.slice(offset, offset + 2), 16) / 255)
            .map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        const luminance = rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
        const foreground = luminance > 0.179 ? '#000000' : '#ffffff';
        return { bg: '', text: '', border: '', dot: '', style: { backgroundColor: color, color: foreground, borderColor: color }, dotStyle: { backgroundColor: foreground } };
    }
    return ASSET_STATUS_COLORS[color] || ASSET_STATUS_COLORS.slate;
}

export function assetStatusConfig(asset: Pick<ITAsset, 'status' | 'status_definition'>): BadgeStyle & { label: string } {
    const fallback = ASSET_STATUS_CONFIG[asset.status] || ASSET_STATUS_CONFIG.inventory;
    const definition = asset.status_definition;
    if (!definition || definition.system_state !== asset.status) return fallback;
    return { ...assetStatusColorStyle(definition.color), label: definition.name };
}

/** Resolve a recorded status without replacing it with the asset's current lifecycle state. */
export function recordedAssetStatusConfig(state: string, id: string | null | undefined, definitions: AssetStatusDefinition[]): BadgeStyle & { label: string } {
    const definition = id
        ? definitions.find(item => item.id === id && item.system_state === state)
        : definitions.find(item => item.is_system && item.system_state === state);
    if (definition) return { ...assetStatusColorStyle(definition.color), label: definition.name };
    return ASSET_STATUS_CONFIG[state] || { ...ASSET_STATUS_COLORS.slate, label: state || '—' };
}

/** Definition IDs distinguish custom statuses that share the same lifecycle state. */
export function matchesAssetStatus(asset: ITAsset, value: string) {
    return value.startsWith('status:')
        ? (asset.asset_status_id || asset.status_definition?.id) === value.slice(7)
        : asset.status === value;
}

export function assetStatusOptions(assets: ITAsset[], definitions?: AssetStatusDefinition[]) {
    const options = [
        ...assets.map(asset => ({
            value: asset.asset_status_id || asset.status_definition?.id ? `status:${asset.asset_status_id || asset.status_definition?.id}` : asset.status,
            label: assetStatusConfig(asset).label,
        })),
        ...(definitions || []).map(item => ({ value: `status:${item.id}`, label: item.name })),
    ];
    return [...new Map(options.map(option => [option.value, option])).values()].sort((a, b) => a.label.localeCompare(b.label));
}
