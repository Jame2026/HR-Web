interface Category {
    id: string;
    name: string;
}
interface Asset {
    category?: string | null;
    type?: string | null;
}

/**
 * Keep this legacy membership rule aligned with the inventory category cards.
 */
export function assetCategoryId(asset: Asset, categories: Category[]) {
    const name = asset.category?.trim().toLowerCase();
    if (name) {
        const exact = categories.find((category) => category.name.trim().toLowerCase() === name);
        if (exact) return exact.id;
        return categories
            .filter((category) => {
                const prefix = category.name.split(':')[0].trim().toLowerCase();
                return prefix && name.startsWith(prefix);
            })
            .sort((a, b) => b.name.split(':')[0].trim().length - a.name.split(':')[0].trim().length)[0]?.id;
    }
    const legacyTypes: Record<string, string> = {
        mobile: 'contact_phone_sim',
        phone: 'contact_phone_sim',
        laptop: 'laptop_bundle',
        desktop: 'desktop_bundle',
        display: 'displays',
        peripheral: 'peripherals',
        furniture: 'furniture',
        server: 'server_network',
        network: 'server_network',
    };
    const id = legacyTypes[asset.type?.toLowerCase() || ''];
    return categories.some((category) => category.id === id) ? id : undefined;
}
