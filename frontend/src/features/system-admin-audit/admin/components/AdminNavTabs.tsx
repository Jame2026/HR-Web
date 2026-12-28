import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import { Lock, Shield, Users } from "lucide-react";
import type { AdminTab } from "../types";

interface AdminNavTabsProps {
  activeTab: AdminTab;
  setActiveTab: (tab: AdminTab) => void;
  pendingResetCount: number;
}

export const AdminNavTabs = memo(function AdminNavTabs({
  activeTab,
  setActiveTab,
  pendingResetCount,
}: AdminNavTabsProps) {
  const $ui = useAppUiText();
  const tabs = [
    { id: "roles", label: "Roles & Permissions", icon: Shield, count: 0 },
    { id: "users", label: "User Management", icon: Users, count: 0 },
    { id: "password-resets", label: "Password Resets", icon: Lock, count: pendingResetCount },
  ] as const;

  return (
    <div className="mb-5 flex max-w-full gap-2 overflow-x-auto border-b border-border">
      {tabs.map(({ id, label, icon: Icon, count }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm transition-colors ${
              active
                ? "border-primary font-medium text-primary"
                : "border-transparent font-normal text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="size-4" strokeWidth={1.5} aria-hidden />
            {$ui(label)}
            {count > 0 && (
              <span className="d-badge d-badge-sm d-badge-outline d-badge-error rounded-full font-medium">{count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
});
