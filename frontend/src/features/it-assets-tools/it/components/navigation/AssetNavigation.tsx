import { useUiText } from "@/hooks/useUiText";
import type { ITTabType } from "../../types";

const items: { key: ITTabType; label: string; icon: string }[] = [
    { key: "categories", label: "Category", icon: "ri-settings-4-line" },
    { key: "assets", label: "Asset Inventory", icon: "ri-box-3-line" },
    { key: "assignments", label: "Assignment and Return", icon: "ri-loop-left-line" },
    { key: "history", label: "History", icon: "ri-calendar-line" },
    { key: "requests", label: "Asset Requests", icon: "ri-file-list-3-line" },
];

export function AssetNavigation({
    currentTab,
    onSelectTab,
}: {
    currentTab: ITTabType;
    onSelectTab: (tab: ITTabType) => void;
}) {
    const $ui = useUiText();
    return (
        <nav
            aria-label={$ui("Asset")}
            className="asset-navigation flex flex-wrap items-center gap-1 border-b border-border pb-3"
        >
            {items.map((item) => {
                const active = currentTab === item.key || (item.key === "assets" && currentTab === "settings");
                return (
                    <button
                        key={item.key}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => onSelectTab(item.key)}
                        className={`inline-flex min-h-10 items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors ${active ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-white hover:text-foreground"}`}
                    >
                        <i className={item.icon} aria-hidden="true" />
                        <span>{$ui(item.label)}</span>
                    </button>
                );
            })}
        </nav>
    );
}
