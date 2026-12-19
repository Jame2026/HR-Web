import { AvatarImageWithFallback } from "@/shared/components/AvatarImageWithFallback";
import { useUiText } from "@/hooks/useUiText";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Link } from "react-router-dom";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";

interface SidebarFooterProps {
  isExpanded: boolean;
  avatarUrl?: string | null;
  displayName: string;
  userEmail?: string;
  signingOut: boolean;
  onSignOut: () => void;
  onNavigate?: () => void;
}

export function SidebarFooter({ isExpanded, avatarUrl, displayName, userEmail, signingOut, onSignOut, onNavigate }: SidebarFooterProps) {
  const tx = useUiText();
  const initials = displayName.split(" ").filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const contact = isPhoneSyntheticEmail(userEmail) ? formatDisplayPhone(syntheticEmailToPhone(userEmail)) : userEmail;
  return (
    <div className="sidebar-footer">
      <nav className="sidebar-utility-nav" aria-label={tx("Account Settings")}>
        <button type="button" className="sidebar-nav-item sidebar-sign-out" onClick={onSignOut} disabled={signingOut} aria-busy={signingOut} aria-label={tx("Sign out")} title={tx("Sign out")}>
          <AppIcon aria-hidden="true" className={`${signingOut ? "ri-loader-4-line animate-spin" : "ri-logout-box-r-line"} sidebar-item-icon`} />
          {isExpanded && <span className="sidebar-item-label">{tx("Sign out")}</span>}
        </button>
      </nav>
      <Link to="/profile" onClick={onNavigate} className="sidebar-account-profile" aria-label={tx("My Profile")} title={displayName}>
        <AvatarImageWithFallback src={avatarUrl} className="sidebar-account-avatar">
          <span className="sidebar-account-avatar sidebar-account-initials">{initials}</span>
        </AvatarImageWithFallback>
        {isExpanded && <span className="sidebar-account-name"><span>{displayName}</span>{contact && <small>{contact}</small>}</span>}
      </Link>
    </div>
  );
}
