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
  const avatarFallbackClass = isDark
    ? "bg-white/10 text-white border-white/10"
    : "bg-[#253C7D]/10 text-[#253C7D] border-[#253C7D]/15";
  const displayNameClass = isDark ? "text-white" : "text-gray-900";
  const roleClass = isDark
    ? "bg-white/10 text-gray-300"
    : "bg-gray-100 text-gray-600";
  const actionColorClass = isDark
    ? "text-gray-400 hover:text-white hover:bg-white/10"
    : "text-gray-500 hover:text-gray-900 hover:bg-gray-100";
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
          } ${isDark ? "hover:bg-white/5" : "hover:bg-gray-100"}`}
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
                <p className="text-[11px] text-gray-500 truncate">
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
          aria-label={themeTitle}
          className={`flex items-center gap-2 p-2 rounded-lg transition-colors cursor-pointer ${actionColorClass} ${
            !isExpanded ? "w-full justify-center" : ""
          }`}
          title={themeTitle}
        >
          {isDark ? (
            <i aria-hidden="true" className="ri-sun-line text-lg text-amber-400" />
          ) : (
            <i aria-hidden="true" className="ri-moon-line text-lg text-gray-500" />
          )}
          {isExpanded && (
            <span className="text-[12px] font-medium">
              {isDark ? "Light Mode" : "Dark Mode"}
            </span>
          )}
        </button>
        {isExpanded && (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapseTitle}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${actionColorClass}`}
            title={collapseTitle}
          >
            <i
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
