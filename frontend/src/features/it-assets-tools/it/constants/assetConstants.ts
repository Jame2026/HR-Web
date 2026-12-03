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
        bg: "bg-success/10",
        text: "text-success",
        border: "border-success/20",
        dot: "bg-success",
    },
    inventory: {
        label: "In Stock",
        bg: "bg-muted",
        text: "text-foreground",
        border: "border-border",
        dot: "bg-muted-foreground",
    },
    maintenance: {
        label: "Under Repair",
        bg: "bg-warning/10",
        text: "text-warning",
        border: "border-warning/20",
        dot: "bg-warning",
    },
    retired: {
        label: "Retired / Decommissioned",
        bg: "bg-destructive/10",
        text: "text-destructive",
        border: "border-destructive/20",
        dot: "bg-destructive",
    },
};

export const INITIAL_ASSET_FORM: AssetFormState = {
    quantity: 1,
    use_for: "",
    brand: "",
    branch_model: "",
    specs: "",
    lifecycle_years: "",
    vendor_supplier: "",
    warranty_years: "",
    warranty_months: "",
    warranty_from: "",
    warranty_to: "",
    name: "",
    asset_tag: "",
    type: "Equipment",
    category: "",
    purchase_date: new Date().toISOString().split("T")[0],
    description: "",
    condition: "",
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
