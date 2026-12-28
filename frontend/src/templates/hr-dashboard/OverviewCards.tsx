import { Icon, type IconName } from './Icon'

type Metric = Readonly<{
  label: string
  value: string
  icon: IconName
  tone: string
}>

type Kpi = Metric & Readonly<{ change: string }>
type Summary = Metric & Readonly<{ detail: string }>

const kpis: Kpi[] = [
  { label: 'Active Employees', value: '184', change: '8%', icon: 'users-round', tone: 'purple' },
  { label: 'Hires This Month', value: '12', change: '20%', icon: 'user-round-plus', tone: 'teal' },
  { label: 'Exits This Month', value: '5', change: '25%', icon: 'user-round-minus', tone: 'navy' },
  { label: 'Open Roles', value: '8', change: '14%', icon: 'clock-3', tone: 'blue' },
]

const summaries: Summary[] = [
  { label: 'Renewals in 30 Days', value: '7', detail: 'Permits & contracts', icon: 'files', tone: 'sand' },
  { label: 'Awaiting Review', value: '16', detail: 'Leave & expenses', icon: 'clipboard-check', tone: 'mint' },
  { label: 'Payroll Cycle', value: 'Verified', detail: 'December 2025', icon: 'calendar-days', tone: 'gold' },
  { label: 'Courses Due', value: '3', detail: 'Required learning', icon: 'presentation', tone: 'sky' },
]

export function KpiCard({ label, value, change, icon, tone }: Kpi) {
  return (
    <article className={`chr-kpi chr-${tone}`}>
      <span className="chr-tile"><Icon name={icon} size={26} /></span>
      <div>
        <h2>{label}</h2>
        <div className="chr-reading">
          <strong>{value}</strong>
          <span className="chr-change" aria-label={`Up ${change}`}><Icon name="arrow-up" size={14} />{change}</span>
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

export function OverviewCards() {
  return (
    <>
      <section className="chr-cards" aria-label="Workforce metrics">
        {kpis.map(metric => <KpiCard key={metric.label} {...metric} />)}
      </section>
      <section className="chr-cards" aria-label="HR reminders">
        {summaries.map(summary => <SummaryCard key={summary.label} {...summary} />)}
      </section>
    </>
  )
}
