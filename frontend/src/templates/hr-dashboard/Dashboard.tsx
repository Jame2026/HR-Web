import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePermissions } from '@/features/auth/hooks/usePermissions'
import { exportSummary } from './exportSummary'
import { Analytics } from './Analytics'
import { Icon } from './Icon'
import { OverviewCards } from './OverviewCards'
import { useCoreHrSummary, type CoreHrSummary } from './useCoreHrSummary'
import './dashboard.css'
import './analytics.css'

/** The same rule as the sidebar's "Add Employee"; the server checks it again. */
function useShortcuts() {
  const { can, canEdit, isReadOnly, isAdmin, isBranchAdmin, role } = usePermissions()
  const manage = can('employees') && canEdit && !isReadOnly && Boolean(isAdmin || isBranchAdmin || role?.employees_manage)
  return [
    { icon: 'user-round-plus', label: 'New Employee', path: '/employees?action=add', allowed: manage },
    { icon: 'file-up', label: 'Import Files', path: '/employees?action=import', allowed: manage },
    { icon: 'network', label: 'Team Structure', path: '/org-chart', allowed: can('org-chart') },
    { icon: 'file-chart-column', label: 'Create Report', path: '/reports?group=core-hr', allowed: can('reports') },
  ] as const
}

type HeaderProps = Readonly<{ data?: CoreHrSummary; canRefresh: boolean; onRefresh: () => void }>

function PageHeader({ data, canRefresh, onRefresh }: HeaderProps) {
  const [showActions, setShowActions] = useState(true)
  const navigate = useNavigate()
  const shortcuts = useShortcuts()
  return (
    <>
      <header className="chr-page-heading">
        <div>
          <h1>People Operations Hub</h1>
          <p>People overview / Staffing, activity and workforce trends</p>
        </div>
        <div className="chr-tools">
          <button disabled={!data} onClick={() => window.print()} className="chr-pdf" aria-label="Print or save as PDF" title="Print or save as PDF"><Icon name="file-text" size={22} /></button>
          <button disabled={!data} onClick={() => { if (data) void exportSummary(data) }} className="chr-xlsx" aria-label="Download spreadsheet" title="Download spreadsheet"><Icon name="sheet" /></button>
          <button disabled={!canRefresh} onClick={onRefresh} aria-label="Refresh"><Icon name="refresh-cw" size={16} /></button>
          <button aria-label="Toggle quick actions" aria-controls="chr-quick-actions" aria-expanded={showActions}
            onClick={() => setShowActions(!showActions)}>
            <Icon name="chevron-down" size={20} />
          </button>
        </div>
      </header>
      <section className="chr-panel chr-shortcuts" aria-label="Quick actions" id="chr-quick-actions" hidden={!showActions}>
        {shortcuts.map(({ icon, label, path, allowed }) => (
          <button className="chr-action" disabled={!allowed} title={allowed ? undefined : 'Your role does not allow this'}
            onClick={() => navigate(path)} key={label}><Icon name={icon} />{label}</button>
        ))}
      </section>
    </>
  )
}

export default function CoreHrDashboard() {
  const { data, hasBranch, loading, failed, refresh } = useCoreHrSummary()
  return (
    <div className="chr-hub">
      <div className="chr-content" aria-busy={loading}>
        <PageHeader data={data} canRefresh={hasBranch && !loading} onRefresh={refresh} />
        {!hasBranch && <p role="status">Select a branch in the header to load dashboard data.</p>}
        {loading && <p role="status">Loading dashboard data…</p>}
        {failed && <p role="alert">Could not load dashboard data. <button onClick={refresh}>Retry</button></p>}
        <OverviewCards data={data} />
        <Analytics data={data} />
      </div>
    </div>
  )
}
