import type { ITAsset } from '../../types';

export const CORE_CATEGORIES = [
    { label: 'All Assets', key: '', icon: 'ri-apps-line' },
    { label: 'Laptops', key: 'laptop', icon: 'ri-macbook-line' },
    { label: 'Smartphones', key: 'smartphone', icon: 'ri-smartphone-line' },
    { label: 'SIM Cards', key: 'sim', icon: 'ri-sim-card-line' },
    { label: 'Desktops', key: 'desktop', icon: 'ri-computer-line' },
    { label: 'Cameras', key: 'camera', icon: 'ri-camera-line' },
];
export function coreCategory(asset: ITAsset) {
    const name = (asset.category || '').toLowerCase();
    if (/laptop|notebook/.test(name)) return 'laptop';
    if (/smartphone|mobile|phone/.test(name)) return 'smartphone';
    if (/sim/.test(name)) return 'sim';
    if (/desktop/.test(name)) return 'desktop';
    if (/camera/.test(name)) return 'camera';
    return name;
}
export function coreStatus(asset: ITAsset) {
    if (asset.status_definition?.system_state === asset.status) return asset.status_definition.name;
    if (asset.status === 'retired') return 'Retired';
    if (asset.status === 'maintenance') return 'In Repair';
    return asset.employee_id ? 'Assigned' : 'In Stock';
}
export function coreModel(asset: ITAsset) {
    const model = asset.branch_model || asset.name;
    return asset.brand ? `${model} (${asset.brand})` : model;
}
export function filterCoreAssets(assets: ITAsset[], category: string, status: string, search: string) {
    const query = search.trim().toLowerCase();
    return assets.filter(asset => (!category || coreCategory(asset) === category) &&
        (!status || coreStatus(asset) === status) && (!query || [asset.asset_tag, asset.brand, asset.branch_model,
            asset.name, asset.serial_number, asset.phone_number, asset.specs]
            .some(value => value?.toLowerCase().includes(query))));
}
export function coreExportRows(assets: ITAsset[], holder: (asset: ITAsset) => string) {
    return [
        ['ASSET TAG', 'CATEGORY', 'BRAND & MODEL', 'SPECIFICATIONS', 'USE FOR', 'SERIAL', 'PHONE #', 'ASSIGNED TO', 'STATUS', 'PURCHASE DATE', 'COST', 'CURRENCY'],
        ...assets.map(a => [a.asset_tag, a.category, coreModel(a),
            a.specs, a.use_for, a.serial_number, a.phone_number, holder(a), coreStatus(a), a.purchase_date?.slice(0, 10), a.price, a.price_currency || 'USD']),
    ];
}
export function coreCsv(assets: ITAsset[], holder: (asset: ITAsset) => string) {
    const cell = (value: unknown) => {
        let text = String(value ?? '');
        if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
        return `"${text.replace(/"/g, '""')}"`;
    };
    return '\uFEFF' + coreExportRows(assets, holder).map(row => row.map(cell).join(',')).join('\r\n');
}
