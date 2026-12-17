import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth, usePermissions } from "@/features/auth";
import { LeaveLoadingSkeleton } from "@/features/leave-holidays/leave/components/LeaveLoadingSkeleton";
import { AssetRouteLoadingSkeleton } from "@/features/it-assets-tools/it/components/AssetRouteLoadingSkeleton";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import type { ReactNode } from "react";

export default function ProtectedRoute({ children }: Readonly<{ children: ReactNode }>) {
  const $ui = useAppUiText();
  const { pathname } = useLocation();
  const { user, loading: authLoading, logout } = useAuth();
  const { role, loading: permLoading, lookupFailed } = usePermissions();

  // Two separate waits: the session itself, then the role that the module guards
  // need. A null `user` before the session resolves means "not known yet", not
  // "signed out", so redirecting on it would bounce valid sessions to /login.
  if (authLoading || (user && permLoading)) {
    // Keep the loading surface consistent with the page being opened: the
    // Leave route shows its own skeleton instead of the generic spinner.
    if (pathname.startsWith("/leave")) {
      return <LeaveLoadingSkeleton />;
    }
    if (pathname === '/assets' || pathname === '/assets/' || pathname === '/it-management') {
      return <AssetRouteLoadingSkeleton />;
    }
    return <PageLoadingSkeleton />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // If the user is authenticated but has no account/role assignment in User Management
  if (!role) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-muted p-4 font-sans">
        <div className="max-w-md w-full bg-white rounded-2xl p-8 border border-border shadow-xl text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
          <div className="w-16 h-16 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 rounded-2xl flex items-center justify-center mx-auto text-amber-600 dark:text-amber-400 shadow-xs">
            <i className="ri-user-unfollow-line text-3xl" />
          </div>

          <div className="space-y-2">
            <h2 className="text-lg font-bold text-foreground">{$ui(lookupFailed ? "Unable to load permissions" : "Access Restricted")}</h2>
            {lookupFailed ? (
              <p role="alert" className="text-xs text-foreground leading-relaxed">
                {$ui("The app could not verify your access. Please try again.")}
              </p>
            ) : (
              <>
                <p className="text-xs text-foreground leading-relaxed">{$ui("Your account (")}<span className="font-semibold text-foreground">{user.email || $ui("Employee")}</span>{$ui(") is not registered or has no active role assigned in")}{" "}<strong>{$ui("User Management")}</strong>.</p>
                <p className="text-[11.5px] text-muted-foreground">{$ui("Please contact your HR Administrator or System Administrator to grant access.")}</p>
              </>
            )}
          </div>

          <div className="space-y-2 pt-2">
            {lookupFailed && (
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full rounded-lg border border-border bg-card px-4 py-2.5 text-xs font-semibold text-foreground hover:bg-muted"
              >
                {$ui("Retry")}
              </button>
            )}
            <button
              type="button"
              onClick={() => logout()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-primary hover:bg-primary text-primary-foreground text-xs font-semibold rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              <i className="ri-logout-box-r-line text-sm" />
              <span>{$ui("Sign Out / Back to Login")}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
