export interface AssetCategoryCardConfig {
    id: string;
    name: string;
    subType: 'Electronic Hardware' | 'Office Supply' | 'Furniture' | string;
    trackingBadges: string[];
    keywords: string[];
    tag?: string;
    color?: string;
    manageQuantity?: boolean;
    allowRequest?: boolean;
    trackSerialNumber?: boolean;
    trackWarranty?: boolean;
    trackTagging?: boolean;
    status?: 'Active' | 'Inactive' | string;
    serialNumber?: string;
    sellerName?: string;
    invoiceRef?: string;
    serialNumbersList?: string[];
    imageUrl?: string | null;
    attachments?: Array<{ name: string; url: string; size?: number; type?: string }>;
}

export const STANDARD_ASSET_CATEGORIES: AssetCategoryCardConfig[] = [
    {
        id: 'contact_phone_sim',
        name: 'Contact: Phone, Sim Card Number',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['phone', 'mobile', 'sim', 'cell', 'contact', 'telecom'],
        tag: 'PHONE-SIM',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'desktop_bundle',
        name: 'Desktop: Mouse, Pad, Keyboard, Monitor, System Unit, Extension Cord',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['desktop', 'workstation', 'pc', 'tower', 'system unit'],
        tag: 'DESK-SET',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'laptop_bundle',
        name: 'Laptop: Mouse, Pad, Charger, Bag, Extension',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['laptop', 'notebook', 'thinkpad', 'macbook', 'latitude'],
        tag: 'LAP-SET',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'office_equipment',
        name: 'Off. Equipment: Name Tage, Officer Card',
        subType: 'Office Supply',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['badge', 'card', 'tag', 'equipment', 'stamp', 'office supply'],
        tag: 'OFF-CARD',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'peripherals',
        name: 'Peripherals: Headset, Mouse, Keyboard, Webcam',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['peripheral', 'mouse', 'keyboard', 'headset', 'webcam', 'accessory'],
        tag: 'PERIPH',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'displays',
        name: 'Display: 24" & 27" LED Workstation Monitors',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['display', 'monitor', 'screen'],
        tag: 'DISP-MON',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'furniture',
        name: 'Office Furniture: Ergonomic Chair, Desk, Cabinet',
        subType: 'Office Supply',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['furniture', 'chair', 'desk', 'table', 'cabinet'],
        tag: 'FURN-OFF',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
    {
        id: 'server_network',
        name: 'Network & Server: Router, Access Point, Switch, Rack',
        subType: 'Electronic Hardware',
        trackingBadges: ['Track Serial Number', 'Track Warranty', 'Track Tagging'],
        keywords: ['server', 'network', 'router', 'switch', 'access point'],
        tag: 'NET-SRV',
        trackSerialNumber: true,
        trackWarranty: true,
        trackTagging: true,
        status: 'Active',
    },
];
