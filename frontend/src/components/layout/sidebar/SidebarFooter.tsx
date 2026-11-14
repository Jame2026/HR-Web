import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link } from "react-router-dom";

export interface SidebarFooterProps {
  readonly isDark: boolean;
  readonly borderClass: string;
  readonly isExpanded: boolean;
  readonly avatarUrl?: string;
  readonly displayName: string;
  readonly initials: string;
  readonly roleName?: string;
  readonly userEmail?: string;
  readonly collapsed: boolean;
  readonly setCollapsed: (v: boolean | ((prev: boolean) => boolean)) => void;
  readonly toggleTheme: () => void;
}

export function SidebarFooter({
  isDark,
  borderClass,
  isExpanded,
  avatarUrl,
  displayName,
  initials,
  roleName,
  userEmail,
  collapsed,
  setCollapsed,
  toggleTheme,
}: SidebarFooterProps) {
  const $ui = useAppUiText();
  const avatarFallbackClass = isDark
    ? "bg-white/10 text-white border-white/10"
    : "bg-primary/10 text-primary border-primary/15";
  const displayNameClass = isDark ? "text-white" : "text-foreground";
  const roleClass = isDark
    ? "bg-white/10 text-gray-300"
    : "bg-muted text-foreground";
  const actionColorClass = isDark
    ? "text-muted-foreground hover:text-white hover:bg-white/10"
    : "text-muted-foreground hover:text-foreground hover:bg-accent";
  const themeTitle = isDark ? "Switch to Light Mode" : "Switch to Dark Mode";
  const collapseTitle = collapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <>
      {/* User */}
      <div className={`shrink-0 border-t ${borderClass} px-3 py-4`}>
        <Link
          to="/profile"
          className={`flex items-center gap-3 rounded-lg transition-all duration-200 p-1.5 -m-1.5 ${
            isExpanded ? "px-2" : "justify-center"
          } ${isDark ? "hover:bg-white/5" : "hover:bg-accent"}`}
        >
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={displayName}
              className={`w-9 h-9 rounded-lg object-cover shrink-0 border ${borderClass}`}
            />
          ) : (
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center text-[12px] font-bold shrink-0 border ${avatarFallbackClass}`}
            >
              {initials}
            </div>
          )}
          {isExpanded && (
            <div className="min-w-0">
              <p className={`text-[13px] font-semibold truncate ${displayNameClass}`}>
                {displayName}
              </p>
              {roleName ? (
                <span
                  className={`inline-flex items-center text-[10px] font-semibold px-1.5 py-0.5 rounded truncate max-w-full ${roleClass}`}
                >
                  {roleName}
                </span>
              ) : (
                <p className="text-[11px] text-muted-foreground truncate">
                  {userEmail}
                </p>
              )}
            </div>
          )}
        </Link>
      </div>

      {/* Theme toggle & Collapse */}
      <div
        className={`shrink-0 flex items-center justify-between border-t ${borderClass} px-3 py-2`}
      >
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={$ui(themeTitle)}
          className={`flex items-center gap-2 p-2 rounded-lg transition-colors cursor-pointer ${actionColorClass} ${
            !isExpanded ? "w-full justify-center" : ""
          }`}
          title={$ui(themeTitle)}
        >
          {isDark ? (
            <AppIcon aria-hidden="true" className="ri-sun-line text-lg text-amber-400" />
          ) : (
            <AppIcon aria-hidden="true" className="ri-moon-line text-lg text-muted-foreground" />
          )}
          {isExpanded && (
            <span className="text-[12px] font-medium">
              {isDark ? $ui("Light Mode") : $ui("Dark Mode")}
            </span>
          )}
        </button>
        {isExpanded && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={$ui(collapseTitle)}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${actionColorClass}`}
            title={$ui(collapseTitle)}
          >
            <AppIcon
              aria-hidden="true"
              className={`${
                collapsed ? "ri-arrow-right-s-line" : "ri-arrow-left-s-line"
              } text-lg`}
            />
          </button>
        )}
      </div>
    </>
  );
}
