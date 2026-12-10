import { assetToday } from "../assetDates";
import type { AssetFormState } from "../types";

export const ASSET_TYPE_CONFIG: Record<string, { label: string; icon: string; color: string; bg: string }> = {
    Desktop: { label: "Desktop", icon: "ri-computer-line", color: "text-primary", bg: "bg-primary/10" },
    Laptop: { label: "Laptop", icon: "ri-macbook-line", color: "text-primary", bg: "bg-primary/10" },
    Display: { label: "Monitor / Display", icon: "ri-tv-2-line", color: "text-primary", bg: "bg-primary/10" },
    Mobile: { label: "Mobile Device", icon: "ri-smartphone-line", color: "text-primary", bg: "bg-primary/10" },
    Phone: { label: "VoIP / Desk Phone", icon: "ri-phone-line", color: "text-primary", bg: "bg-primary/10" },
    Peripheral: {
        label: "Peripheral & Accessory",
        icon: "ri-keyboard-line",
        color: "text-primary",
        bg: "bg-primary/10",
    },
    Server: { label: "Server Infrastructure", icon: "ri-server-line", color: "text-primary", bg: "bg-primary/10" },
    Network: { label: "Network & Router", icon: "ri-wifi-line", color: "text-primary", bg: "bg-primary/10" },
    Power: { label: "Power & UPS", icon: "ri-flashlight-line", color: "text-primary", bg: "bg-primary/10" },
    Furniture: { label: "Office Equipment", icon: "ri-armchair-line", color: "text-foreground", bg: "bg-muted" },
    Other: { label: "Other Asset", icon: "ri-box-3-line", color: "text-foreground", bg: "bg-muted" },
};

export const ASSET_STATUS_CONFIG: Record<
    string,
    { label: string; bg: string; text: string; border: string; dot: string }
> = {
    active: {
        label: "Assigned",
        bg: "bg-emerald-50 dark:bg-emerald-950/40",
        text: "text-emerald-700 dark:text-emerald-300",
        border: "border-emerald-200 dark:border-emerald-800",
        dot: "bg-emerald-500",
    },
    inventory: {
        label: "In Stock",
        bg: "bg-blue-50 dark:bg-blue-950/40",
        text: "text-blue-700 dark:text-blue-300",
        border: "border-blue-200 dark:border-blue-800",
        dot: "bg-blue-500",
    },
    maintenance: {
        label: "Under Repair",
        bg: "bg-amber-50 dark:bg-amber-950/40",
        text: "text-amber-800 dark:text-amber-300",
        border: "border-amber-200 dark:border-amber-800",
        dot: "bg-amber-500",
    },
    retired: {
        label: "Retired / Decommissioned",
        bg: "bg-red-50 dark:bg-red-950/40",
        text: "text-red-700 dark:text-red-300",
        border: "border-red-200 dark:border-red-800",
        dot: "bg-red-500",
    },
};

const CONDITION_COLORS: Record<string, string> = {
    new: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800",
    good: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
    fair: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
    poor: "bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800",
    damaged: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
    broken: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800",
};

export function assetConditionClasses(condition?: string | null): string {
    return CONDITION_COLORS[condition?.trim().toLowerCase() || ''] || 'bg-muted text-muted-foreground border-border';
}

export const INITIAL_ASSET_FORM: AssetFormState = {
    quantity: 1,
    asset_status_id: "",
    use_for: "",
    brand: "",
    branch_model: "",
    specs: "",
    lifecycle_years: "",
    vendor_supplier: "",
    vendor_phone: "",
    vendor_telegram: "",
    warranty_years: "",
    warranty_months: "",
    warranty_from: "",
    warranty_to: "",
    name: "",
    asset_tag: "",
    type: "Equipment",
    category: "",
    purchase_date: assetToday(),
    description: "",
    condition: "",
    condition_notes: "",
    price: 0,
    price_currency: "USD",
    site: "",
    serial_number: "",
    imei: "",
    phone_number: "",
    branch_id: "",
    employee_id: "",
    status: "inventory",
    photo_url: null,
    attachments: [],
};
