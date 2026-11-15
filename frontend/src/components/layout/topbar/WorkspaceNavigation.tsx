import { AppIcon } from "@/shared/components/ui/app-icon";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/ui/button";
import { useSidebar } from "../SidebarContext";

export default function WorkspaceNavigation() {
  const { collapsed, toggle } = useSidebar();
  const { t } = useTranslation();
  return (
    <div className="topbar-desktop-nav shrink-0 items-center">
      <Button type="button" variant="outline" size="icon" onClick={toggle}
        className="h-11 w-11 rounded-full border-border/80 bg-card shadow-none"
        aria-label={t(collapsed ? "nav.expand" : "nav.collapse")}
        aria-expanded={!collapsed}>
        <AppIcon aria-hidden="true" className="ri-side-bar-line text-xl" />
      </Button>
    </div>
  );
}
