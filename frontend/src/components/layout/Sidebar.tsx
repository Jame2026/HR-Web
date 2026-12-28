import { useLayoutEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useUiText } from "@/hooks/useUiText";
import { useBranchScope } from "@/context/BranchContext";
import { useAuth, isBootstrapAdminEmail, usePermissions } from "@/features/auth";
import { SIDEBAR_WIDTH, useSidebar } from "./sidebar/useSidebar";
import { activePath, desktopSections } from "./sidebar/desktopNavigation";
import { NavItem } from "./sidebar/NavItem";

export default function Sidebar() {
  const tx = useUiText();
  const location = useLocation();
  const { collapsed } = useSidebar();
  const { user } = useAuth();
  const { isPartnerBranchBlocked } = useBranchScope();
  const { can, role, canEdit, isReadOnly, canViewSalary, isAdmin, isBranchAdmin, isSuperAdmin, isChairperson, isEmployee, isLineManager, loading } = usePermissions();
  const sections = desktopSections({
    can,
    superAdmin: isSuperAdmin,
    recycleBin: isAdmin || isBranchAdmin || isBootstrapAdminEmail(user?.email),
    manageEmployees: canEdit && !isReadOnly && !isPartnerBranchBlocked && (isAdmin || isBranchAdmin || !!role?.employees_manage),
    syncAttendance: !loading && !!role && !isEmployee && (isSuperAdmin || isAdmin || isLineManager),
    salary: canViewSalary,
    employee: isEmployee,
    manageAssets: !loading && !isEmployee && !isChairperson,
  });
  const dashboard = location.pathname === "/dashboard";
  const current = activePath(sections, location);

  useLayoutEffect(() => {
    const width = collapsed ? SIDEBAR_WIDTH.collapsed : SIDEBAR_WIDTH.expanded;
    document.body.style.setProperty("--sidebar-width", `${dashboard && !collapsed ? 272 : width}px`);
    return () => { document.body.style.removeProperty("--sidebar-width"); };
  }, [collapsed, dashboard]);

  return (
    <aside id="workspace-sidebar" className="desktop-sidebar workspace-sidebar" data-dashboard={dashboard} inert={collapsed} aria-label={tx("Workspace")}>
      <Link className="sidebar-brand" to={can("dashboard") ? "/dashboard" : "/self-service"}>
        <img src="/logo-mark.png" alt="HRM-OPS System Management" width="62" height="53" />
      </Link>
      <nav className="sidebar-navigation" aria-label={tx("Workspace")}>
        {sections.map(section => (
          <section key={section.label} aria-label={tx(section.label)}>
            <h2><span aria-hidden="true">{section.icon}</span>{tx(section.label)}</h2>
            {section.items.map(item => (
              <NavItem key={item.path ?? item.label} item={item} current={current} parent={section.label} />
            ))}
          </section>
        ))}
      </nav>
    </aside>
  );
}
