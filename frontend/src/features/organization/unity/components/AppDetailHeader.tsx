import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { UnityApp } from "../types";

interface AppDetailHeaderProps {
  app: UnityApp;
  activeTab: "access" | "activity" | "info";
  setActiveTab: (t: "access" | "activity" | "info") => void;
  onClose: () => void;
}

export const AppDetailHeader = memo(function AppDetailHeader({
  app,
  activeTab,
  setActiveTab,
  onClose,
}: AppDetailHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div>
      {/* Top App Info Bar */}
      <div className="p-6 border-b border-border flex items-start gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-lg shrink-0 shadow-2xs"
          style={{ backgroundColor: app.color }}
        >
          <i className={`${app.icon} w-6 h-6 flex items-center justify-center`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[16px] font-bold text-foreground leading-tight">{app.name}</p>
          <p className="text-[12px] text-muted-foreground mt-0.5">
            {app.vendor}{" "}{$ui("&middot; v")}{app.version}
          </p>
        </div>
        <button
          onClick={onClose}
          className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-accent transition-colors cursor-pointer"
        >
          <i className="ri-close-line text-muted-foreground text-lg" />
        </button>
      </div>

      {/* Tab Bar */}
      <div className="px-6 py-3 border-b border-border flex gap-1 bg-muted">
        {(["access", "activity", "info"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === t
                ? "bg-white text-primary shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
});
