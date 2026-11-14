import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { ReactNode } from "react";
import { isBootstrapAdminEmail, useAuth, usePermissions } from "@/features/auth";
import { ErrorBoundary } from "@/components/ErrorBoundary";

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function AccessDenied({ message }: Readonly<{ message: string }>) {
  const $ui = useAppUiText();
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F8F7] p-6">
      <div className="text-center">
        <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
          <i className="ri-lock-line text-3xl text-red-400" />
        </div>
        <h2 className="text-lg font-bold text-foreground">{$ui("Access Denied")}</h2>
        <p className="text-sm text-muted-foreground mt-1">{message}</p>
      </div>
    </div>
  );
}

export function RequireAdmin({ children }: Readonly<{ children: ReactNode }>) {
  const { isAdmin, isBranchAdmin, loading } = usePermissions();
  const { user } = useAuth();

  if (loading && !isBootstrapAdminEmail(user?.email)) return <LoadingScreen />;
  if (!isAdmin && !isBranchAdmin && !isBootstrapAdminEmail(user?.email)) {
    return <AccessDenied message="You don't have permission to access the admin portal." />;
  }
  return <ErrorBoundary fallbackTitle="Admin Portal Error">{children}</ErrorBoundary>;
}

export function RequireRecycleBin({ children }: Readonly<{ children: ReactNode }>) {
  const { user } = useAuth();

  if (!user) {
    return <AccessDenied message="Please sign in to access the Recycle Bin." />;
  }
  return <ErrorBoundary fallbackTitle="Recycle Bin Error">{children}</ErrorBoundary>;
}

export function RequireModule({ module, children }: Readonly<{ module: string | string[]; children: ReactNode }>) {
  const { can, loading, role, isSuperAdmin } = usePermissions();

  if (loading) return <LoadingScreen />;
  if (isSuperAdmin) {
    return <ErrorBoundary fallbackTitle="Module Error">{children}</ErrorBoundary>;
  }

  const checkSingle = (m: string) => {
    if (m === "leave" && (can("leave") || role?.leave_approve)) return true;
    return can(m);
  };

  const hasAccess = Array.isArray(module) ? module.some(checkSingle) : checkSingle(module);
  if (!hasAccess) {
    return <AccessDenied message="You don't have permission to access this module. Ask an admin to grant it in the Admin Portal." />;
  }
  return <ErrorBoundary fallbackTitle={`Error loading ${Array.isArray(module) ? module.join(", ") : module} module`}>{children}</ErrorBoundary>;
}
