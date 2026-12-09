import type { ITTabType } from "./types";

export type AssetNavigationAction = "register" | "assign" | "return" | "purchase" | "repair";

export const assetNavigationItems: { key: ITTabType; label: string; icon: string; action?: AssetNavigationAction; manageOnly?: boolean }[] = [
    { key: "report", label: "Report", icon: "ri-bar-chart-box-line" },
    { key: "assets", action: "register", label: "Register Asset", icon: "ri-add-circle-line" },
    { key: "assignments", action: "assign", label: "Assign Asset", icon: "ri-user-add-line" },
    { key: "assignments", action: "return", label: "Return Asset", icon: "ri-arrow-go-back-line" },
    { key: "movement", label: "Asset Movement", icon: "ri-route-line" },
    { key: "assets", action: "purchase", label: "Request Purchase", icon: "ri-shopping-cart-line", manageOnly: true },
    { key: "assets", action: "repair", label: "Request Repair", icon: "ri-tools-line", manageOnly: true },
    { key: "history", label: "History", icon: "ri-calendar-line" },
    { key: "requests", label: "Asset Requests", icon: "ri-file-list-3-line" },
];
