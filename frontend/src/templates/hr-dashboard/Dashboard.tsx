import { useState } from 'react'
import { Analytics } from './Analytics'
import { Icon } from './Icon'
import { OverviewCards } from './OverviewCards'
import { useCoreHrSummary } from './useCoreHrSummary'
import './dashboard.css'
import './analytics.css'

const shortcuts = [
  { icon: 'user-round-plus', label: 'New Employee' },
  { icon: 'file-up', label: 'Import Files' },
  { icon: 'network', label: 'Team Structure' },
  { icon: 'file-chart-column', label: 'Create Report' },
] as const

function PageHeader({ canRefresh, onRefresh }: Readonly<{ canRefresh: boolean; onRefresh: () => void }>) {
  const [showActions, setShowActions] = useState(true)
  return (
    <>
      <header className="chr-page-heading">
        <div>
          <h1>People Operations Hub</h1>
          <p>People overview / Staffing, activity and workforce trends</p>
        </div>
        <div className="chr-tools">
          <button disabled className="chr-pdf" aria-label="PDF preview"><Icon name="file-text" size={22} /></button>
          <button disabled className="chr-xlsx" aria-label="Spreadsheet preview"><Icon name="sheet" /></button>
          <button disabled={!canRefresh} onClick={onRefresh} aria-label="Refresh"><Icon name="refresh-cw" size={16} /></button>
          <button aria-label="Toggle quick actions" aria-controls="chr-quick-actions" aria-expanded={showActions}
            onClick={() => setShowActions(!showActions)}>
            <Icon name="chevron-down" size={20} />
          </button>
          <button disabled className="chr-action"><Icon name="settings" size={16} />Preferences</button>
          <button disabled className="chr-action chr-primary"><Icon name="refresh-cw" size={16} />Sync Now</button>
        </div>
      </header>
      <section className="chr-panel chr-shortcuts" aria-label="Quick actions" id="chr-quick-actions" hidden={!showActions}>
        {shortcuts.map(({ icon, label }) => (
          <button className="chr-action" disabled key={label}><Icon name={icon} />{label}</button>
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
        <PageHeader canRefresh={hasBranch && !loading} onRefresh={refresh} />
        {!hasBranch && <p role="status">Select a branch in the header to load dashboard data.</p>}
        {loading && <p role="status">Loading dashboard data…</p>}
        {failed && <p role="alert">Could not load dashboard data. <button onClick={refresh}>Retry</button></p>}
        <OverviewCards data={data} />
        <Analytics data={data} />
      </div>
    </div>
  )
}
