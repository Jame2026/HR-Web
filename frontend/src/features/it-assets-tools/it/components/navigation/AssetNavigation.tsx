import { useUiText } from "@/hooks/useUiText";
import type { ITTabType } from "../../types";

import { assetNavigationItems, type AssetNavigationAction } from "../../assetNavigationItems";

export function AssetNavigation({
    currentTab,
    currentAction,
    canManage,
    onSelectTab,
}: {
    currentTab: ITTabType;
    currentAction: string | null;
    canManage: boolean;
    onSelectTab: (tab: ITTabType, action?: AssetNavigationAction) => void;
}) {
    const $ui = useUiText();
    return (
        <nav
            aria-label={$ui("Asset")}
            className="asset-navigation flex flex-wrap items-center gap-1 border-b border-border pb-3"
        >
            {assetNavigationItems.filter((item) => canManage || !item.manageOnly).map((item) => {
                const active = (currentTab === item.key && (item.action ? item.action === currentAction : currentAction !== "purchase" && currentAction !== "repair")) || (item.key === "assets" && !item.action && (currentTab === "settings" || currentTab === "categories"));
                return (
                    <button
                        key={item.action ?? item.key}
                        type="button"
                        aria-current={active ? "page" : undefined}
                        onClick={() => onSelectTab(item.key, item.action)}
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
