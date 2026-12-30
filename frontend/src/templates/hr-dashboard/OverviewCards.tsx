import { Icon, type IconName } from './Icon'
import type { CoreHrSummary } from './useCoreHrSummary'

type Metric = Readonly<{
  label: string
  value: string
  icon: IconName
  tone: string
}>

type Kpi = Metric & Readonly<{ change?: number }>
type Summary = Metric & Readonly<{ detail: string }>

const UNAVAILABLE = '—'

/** Month-over-month percentage. Undefined when there is no earlier value to compare with. */
function percentChange(metric?: { value: number; previous: number }) {
  if (!metric?.previous) return undefined
  return Math.round(((metric.value - metric.previous) / metric.previous) * 100)
}

function count(value?: number) {
  return value === undefined ? UNAVAILABLE : value.toLocaleString()
}

function kpis(data?: CoreHrSummary): Kpi[] {
  return [
    { label: 'Active Employees', value: count(data?.active.value), change: percentChange(data?.active), icon: 'users-round', tone: 'purple' },
    { label: 'Hires This Month', value: count(data?.hires.value), change: percentChange(data?.hires), icon: 'user-round-plus', tone: 'teal' },
    { label: 'Exits This Month', value: count(data?.exits.value), change: percentChange(data?.exits), icon: 'user-round-minus', tone: 'navy' },
    { label: 'Open Roles', value: count(data?.openRoles), icon: 'clock-3', tone: 'blue' },
  ]
}

function payrollCard(data?: CoreHrSummary) {
  const run = data?.payroll
  const status = run ? run.status.charAt(0).toUpperCase() + run.status.slice(1).replaceAll('_', ' ') : UNAVAILABLE
  const noRun = data ? 'No payroll run' : UNAVAILABLE
  return { value: status, detail: run?.period ?? noRun }
}

function summaries(data?: CoreHrSummary): Summary[] {
  return [
    { label: 'Renewals in 30 Days', value: count(data?.renewals), detail: 'Contracts ending', icon: 'files', tone: 'sand' },
    { label: 'Awaiting Review', value: count(data?.awaitingReview), detail: 'Leave & expenses', icon: 'clipboard-check', tone: 'mint' },
    { label: 'Payroll Cycle', ...payrollCard(data), icon: 'calendar-days', tone: 'gold' },
    { label: 'Courses Due', value: count(data?.coursesDue), detail: 'Due or overdue', icon: 'presentation', tone: 'sky' },
  ]
}

export function KpiCard({ label, value, change, icon, tone }: Kpi) {
  return (
    <article className={`chr-kpi chr-${tone}`}>
      <span className="chr-tile"><Icon name={icon} size={26} /></span>
      <div>
        <h2>{label}</h2>
        <div className="chr-reading">
          <strong>{value}</strong>
          {change !== undefined && (
            <span className="chr-change" aria-label={`${change < 0 ? 'Down' : 'Up'} ${Math.abs(change)}% from last month`}>
              {change > 0 && <Icon name="arrow-up" size={14} />}{change}%
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

export function SummaryCard({ label, value, detail, icon, tone }: Summary) {
  return (
    <article className="chr-panel chr-summary">
      <div>
        <div><strong>{value}</strong><h2>{label}</h2></div>
        <span className={`chr-tile chr-${tone}`}><Icon name={icon} size={20} /></span>
      </div>
      <footer>
        <span>{detail}</span>
        <button disabled aria-label={`View ${label}`}>View All</button>
      </footer>
    </article>
  )
}

export function OverviewCards({ data }: Readonly<{ data?: CoreHrSummary }>) {
  return (
    <>
      <section className="chr-cards" aria-label="Workforce metrics">
        {kpis(data).map(metric => <KpiCard key={metric.label} {...metric} />)}
      </section>
      <section className="chr-cards" aria-label="HR reminders">
        {summaries(data).map(summary => <SummaryCard key={summary.label} {...summary} />)}
      </section>
    </>
  )
}
