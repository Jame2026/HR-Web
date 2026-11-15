import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link, useLocation } from "react-router-dom";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface SidebarFooterProps {
  isExpanded: boolean;
  avatarUrl?: string | null;
  displayName: string;
  userEmail?: string;
  canNotifications: boolean;
  unreadCount: number;
  signingOut: boolean;
  onSignOut: () => void;
  onNavigate?: () => void;
}

export function SidebarFooter({ isExpanded, avatarUrl, displayName, userEmail, canNotifications, unreadCount, signingOut, onSignOut, onNavigate }: SidebarFooterProps) {
  const tx = useUiText();
  const { pathname } = useLocation();
  const initials = displayName.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const contact = isPhoneSyntheticEmail(userEmail) ? formatDisplayPhone(syntheticEmailToPhone(userEmail)) : userEmail;
  return (
    <div className="sidebar-footer">
      <nav className="sidebar-utility-nav" aria-label={tx("Account Settings")}>
        {canNotifications && (
          <Link to="/notifications" onClick={onNavigate} className="sidebar-nav-item" aria-current={pathname.startsWith("/notifications") ? "page" : undefined} aria-label={unreadCount ? `${tx("Notifications")}, ${tx("Unread")}: ${unreadCount}` : tx("Notifications")} title={tx("Notifications")}>
            <span className="sidebar-icon-wrap"><AppIcon aria-hidden="true" className="ri-notification-3-line sidebar-item-icon" /></span>
            {isExpanded && <span className="sidebar-item-label">{tx("Notifications")}</span>}
            {unreadCount > 0 && <span aria-hidden="true" className="sidebar-footer-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
          </Link>
        )}
        <Link to="/settings/preferences" onClick={onNavigate} className="sidebar-nav-item" aria-current={pathname === "/settings/preferences" ? "page" : undefined} aria-label={tx("Settings")} title={tx("Settings")}>
          <AppIcon aria-hidden="true" className="ri-settings-3-line sidebar-item-icon" />
          {isExpanded && <span className="sidebar-item-label">{tx("Settings")}</span>}
        </Link>
        <button type="button" className="sidebar-nav-item sidebar-sign-out" onClick={onSignOut} disabled={signingOut} aria-busy={signingOut} aria-label={tx("Sign out")} title={tx("Sign out")}>
          <AppIcon aria-hidden="true" className={`${signingOut ? "ri-loader-4-line animate-spin" : "ri-logout-box-r-line"} sidebar-item-icon`} />
          {isExpanded && <span className="sidebar-item-label">{tx("Sign out")}</span>}
        </button>
      </nav>
      <Link to="/profile" onClick={onNavigate} className="sidebar-account-profile" aria-label={tx("My Profile")} title={displayName}>
        {avatarUrl ? <img src={avatarUrl} alt="" className="sidebar-account-avatar" /> : <span className="sidebar-account-avatar sidebar-account-initials">{initials}</span>}
        {isExpanded && <span className="sidebar-account-name"><span>{displayName}</span>{contact && <small>{contact}</small>}</span>}
      </Link>
    </div>
  );
}
