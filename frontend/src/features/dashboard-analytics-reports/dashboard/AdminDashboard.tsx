import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { useAuth, usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { getUiLocale } from "@/i18n/locale";
import { toast } from "@/components/Toast";
import { DashboardCharts } from "./components/DashboardCharts";
import { DashboardIcon, type IconName } from "./components/DashboardIcon";
import { useAdminDashboard, type Scope } from "./hooks/useAdminDashboard";
import { percent } from "./metrics";
import "./dashboard.css";

const desktop = globalThis.matchMedia?.("(min-width: 768px)");
function subscribe(update: () => void) {
  desktop?.addEventListener("change", update);
  return () => desktop?.removeEventListener("change", update);
}

export function AdminDashboard() {
  const visible = useSyncExternalStore(subscribe, () => desktop?.matches, () => false);
  const { user } = useAuth();
  const { can, canViewSalary, role } = usePermissions();
  const { targetBranch, selectedBranchId, selectedSiteId, visibleBranches, loading } = useBranchScope();
  if (!visible) return null;
  const branch = visibleBranches.find(row => row.id === targetBranch && row.id === selectedBranchId);
  const scope = { branch: selectedSiteId || loading ? "" : branch?.id ?? "", analytics: can("analytics"), reports: can("reports"),
    salary: canViewSalary && can("payroll") };
  return <BranchDashboard key={JSON.stringify([user?.id, role?.name, scope])} scope={scope} name={branch?.name ?? ""} />;
}

type Data = ReturnType<typeof useAdminDashboard>;
type Card = { title: string; value?: string; detail?: string; icon: IconName; path?: string; warning?: boolean };

function cards(data: Data, locale: string): Card[] {
  const stats = data.summary;
  const amount = stats?.payroll;
  const money = amount != null && data.currency ? new Intl.NumberFormat(locale, {
    style: "currency", currency: data.currency, currencyDisplay: "narrowSymbol", notation: "compact", maximumFractionDigits: 2,
  }).format(amount) : undefined;
  const share = percent(stats?.hires, stats?.employees);
  return [
    { title: "Total Employees", value: stats?.employees?.toLocaleString(locale), icon: "people_team",
      detail: stats?.hires == null ? undefined : "+" + stats.hires + " mo" },
    { title: "Present Today", value: data.present?.toLocaleString(locale), icon: "person_available",
      detail: percent(data.present, stats?.employees), warning: !data.present },
    { title: "Payroll MTD", value: money, icon: "wallet", detail: money && stats?.paid ? "Paid" : undefined },
    { title: "Pending Approvals", value: stats?.pending?.toLocaleString(locale), icon: "clipboard_task",
      detail: stats?.pending == null ? undefined : "Leave only", warning: true },
    { title: "New Hires This Month", value: stats?.hires?.toLocaleString(locale), icon: "person_add",
      detail: share && share + " of workforce", path: "/employees" },
    { title: "On Leave Today", value: stats?.onLeave?.toLocaleString(locale), icon: "calendar_cancel",
      detail: stats?.pending == null ? undefined : stats.pending + " pending req", path: "/leave" },
    { title: "Open Positions", value: stats?.jobs?.toLocaleString(locale), icon: "briefcase",
      detail: stats?.departments == null ? undefined : stats.departments + " departments", path: "/hire?tab=jobs" },
    { title: "Policy Compliance", icon: "shield_checkmark", detail: "Data unavailable" },
  ];
}

function CardRow({ items, primary, loading }: Readonly<{ items: Card[]; primary: boolean; loading: boolean }>) {
  const { can } = usePermissions();
  return <div className={primary ? "hr-kpis" : "hr-stats"}>
    {items.map(item => <article key={item.title}>
      <div className="hr-tile"><DashboardIcon name={item.icon} /></div>
      <div className="hr-number">
        <h2>{item.title}</h2>
        <div>
          {loading && item.value == null ? <span className="hr-loading" aria-label="Loading" /> :
            <strong aria-label={item.value == null ? "Unavailable" : undefined}>{item.value ?? "—"}</strong>}
          {primary && item.detail && <small data-warning={item.warning}>{item.detail}</small>}
        </div>
      </div>
      {!primary && <footer>
        <span><b>{item.detail?.split(" ")[0]}</b>{item.detail?.slice(item.detail.indexOf(" "))}</span>
        {item.path && can(item.path.slice(1).split("?")[0]) &&
          <Link to={item.path} aria-label={"View all: " + item.title}>View All</Link>}
      </footer>}
    </article>)}
  </div>;
}

function QuickActions() {
  const { can, canEdit, isReadOnly, isAdmin, isBranchAdmin, role } = usePermissions();
  const manage = canEdit && !isReadOnly && (isAdmin || isBranchAdmin || role?.employees_manage);
  const actions = [
    { label: "Add Employee", icon: "person_add", path: "/employees?action=add", allowed: manage && can("employees") },
    { label: "Run Payroll", icon: "money", path: "/payroll-module", allowed: can("payroll") },
    { label: "Export Report", icon: "arrow_download", path: "/reports", allowed: can("reports") },
    { label: "Schedule Interview", icon: "calendar_add", path: "/hire?tab=interviews", allowed: canEdit && can("hire") },
    { label: "View Org Chart", icon: "organization", path: "/org-chart", allowed: can("org-chart") },
  ] as const;
  const visible = actions.filter(action => action.allowed);
  if (!visible.length) return null;
  return <nav className="hr-quick" aria-label="Quick actions">{visible.map(action =>
    <Link key={action.label} to={action.path} title={action.icon === "money" ? "Payroll module · Coming soon" : undefined}>
      <DashboardIcon name={action.icon} />{action.label}
    </Link>)}</nav>;
}

function BranchDashboard({ scope, name }: Readonly<{ scope: Scope; name: string }>) {
  const data = useAdminDashboard(scope);
  const [collapsed, setCollapsed] = useState(false);
  const exportSession = useRef<AbortController | null>(null);
  useEffect(() => () => exportSession.current?.abort(), []);
  const [exporting, setExporting] = useState(false);
  const locale = getUiLocale("en-GB");
  const items = cards(data, locale);
  const date = new Date().toLocaleDateString(locale, { dateStyle: "full", timeZone: data.zone });
  const disabled = exporting || data.loading || !(data.summary || data.series);
  async function download(excel: boolean) {
    if (disabled || exportSession.current) return;
    const session = new AbortController();
    exportSession.current = session;
    setExporting(true);
    try {
      const { exportToExcel, exportToPDF } = await import("../reports/exportUtils");
      if (session.signal.aborted) return;
      const columns = ["Branch", "Metric", "Value", "Detail"];
      const rows = items.filter(item => item.value != null).map(item => ({
        branch: name, metric: item.title, value: item.value ?? "", detail: item.detail ?? "",
      }));
      if (data.series && !data.series.empty) {
        for (const row of data.series.months) {
          rows.push({ branch: name, metric: data.year + "-" + String(row.month + 1).padStart(2, "0"),
            value: String(row.present), detail: "Present · Leave " + row.leave + " · Absent " + row.absent });
        }
      }
      if (excel) exportToExcel("dashboard", columns, rows);
      else exportToPDF("dashboard", columns, rows, data.today, data.today, true);
    } catch {
      toast.error("Dashboard export failed. Try again.");
    } finally {
      exportSession.current = null;
      if (!session.signal.aborted) setExporting(false);
    }
  }
  return <div className="hr-dashboard">
    <div className="hr-heading">
      <div><h1>HR Admin Dashboard</h1><p>{date} · Last synced: Unavailable</p><span className="hr-print-name">{name}</span></div>
      <div className="hr-tools">
        {scope.reports && <>
          <button aria-label="Export PDF" disabled={disabled} onClick={() => void download(false)}><DashboardIcon name="document_pdf" /></button>
          <button aria-label="Export Excel" disabled={disabled} onClick={() => void download(true)}><DashboardIcon name="document_table" /></button>
        </>}
        <button aria-label="Refresh dashboard" onClick={data.refresh} disabled={!scope.branch || data.loading}><DashboardIcon name="arrow_clockwise" /></button>
        <button aria-label={collapsed ? "Expand dashboard" : "Collapse dashboard"} aria-expanded={!collapsed}
          aria-controls="hr-dashboard-body" onClick={() => setCollapsed(!collapsed)}>
          <DashboardIcon name={collapsed ? "chevron_down" : "chevron_up"} />
        </button>
        <button disabled title="Dashboard synchronization is unavailable"><DashboardIcon name="arrow_sync" />Sync Now</button>
        <button className="hr-print" onClick={() => globalThis.print()} disabled={collapsed}><DashboardIcon name="print" />Print Dashboard</button>
      </div>
    </div>
    <div id="hr-dashboard-body" hidden={collapsed} aria-busy={data.loading}>
      <QuickActions />
      {data.failed && <p role="alert">Some dashboard data could not be loaded. <button disabled={data.loading} onClick={data.refresh}>Retry</button></p>}
      {!scope.branch && <p role="status">Select a branch in the header to load dashboard data.</p>}
      {!scope.analytics && !scope.reports && <p role="status">Dashboard statistics require Analytics or Reports access.</p>}
      <CardRow items={items.slice(0, 4)} primary loading={data.loading} />
      <CardRow items={items.slice(4)} primary={false} loading={data.loading} />
      <DashboardCharts data={data} locale={locale} />
    </div>
  </div>;
}
