import type { CoreHrSummary } from './useCoreHrSummary'

const TEAM_COLORS = ['#5958f5', '#08b888', '#ffad00', '#ef484c', '#9148fc', '#11abc6']
const PLOT_WIDTH = 1100
const PLOT_HEIGHT = 200

/** Keeps one colour per slice by folding the smallest teams into "Other". */
function teamShares(teams: CoreHrSummary['teams']) {
  const total = teams.reduce((sum, team) => sum + team.count, 0)
  const limit = TEAM_COLORS.length
  const shown = teams.length <= limit ? teams : [
    ...teams.slice(0, limit - 1),
    { name: 'Other', count: teams.slice(limit - 1).reduce((sum, team) => sum + team.count, 0) },
  ]
  let end = 0
  return shown.map((team, index) => {
    const start = end
    end += (team.count / total) * 100
    return { ...team, start, end, color: TEAM_COLORS[index], percent: Math.round((team.count / total) * 100) }
  })
}

function Distribution({ teams }: Readonly<{ teams: CoreHrSummary['teams'] }>) {
  const shares = teamShares(teams)
  const slices = shares.map(share => `${share.color} ${share.start}% ${share.end}%`).join(', ')
  const description = shares.map(share => `${share.name} ${share.count} (${share.percent}%)`).join(', ')
  return (
    <article className="chr-panel chr-chart">
      <h2>Workforce by Team</h2>
      <div className="chr-distribution">
        {shares.length ? (
          <>
            <div className="chr-donut" role="img" aria-label={`Team shares: ${description}`}
              style={{ background: `conic-gradient(${slices})` }} />
            <ul className="chr-legend">
              {shares.map(share => (
                <li key={share.name}><i style={{ background: share.color }} />{share.name} <b>{share.count}</b></li>
              ))}
            </ul>
          </>
        ) : <p>No active employees</p>}
      </div>
    </article>
  )
}

function monthName(month: string) {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
}

function Trend({ months }: Readonly<{ months: CoreHrSummary['turnover'] }>) {
  const peak = Math.max(2, Math.ceil(Math.max(0, ...months.map(month => month.rate))))
  const step = PLOT_WIDTH / Math.max(1, months.length - 1)
  const line = months
    .map((month, index) => `${index ? 'L' : 'M'}${index * step} ${PLOT_HEIGHT * (1 - month.rate / peak)}`)
    .join(' ')
  const description = months.map(month => `${monthName(month.month)} ${month.rate}%`).join(', ')
  return (
    <article className="chr-panel chr-chart">
      <h2>Monthly Turnover (12 Months)</h2>
      <div className="chr-trend" role="img" aria-label={`Monthly turnover: ${description || 'unavailable'}`}>
        <div className="chr-plot">
          {[1, 0.75, 0.5, 0.25, 0].map(share => (
            <div className="chr-gridline" key={share}><span>{share * peak}%</span></div>
          ))}
          {line && (
            <svg viewBox={`0 0 ${PLOT_WIDTH} ${PLOT_HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
              <path fill="#ffad16" fillOpacity=".1" d={`${line} V${PLOT_HEIGHT} H0Z`} />
              <path d={line} fill="none" stroke="#f59d00" strokeWidth="3" vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          <div className="chr-months">{months.map(month => <span key={month.month}>{monthName(month.month)}</span>)}</div>
        </div>
      </div>
    </article>
  )
}

export function Analytics({ data }: Readonly<{ data?: CoreHrSummary }>) {
  return (
    <section className="chr-analytics" aria-label="Workforce analytics">
      <Distribution teams={data?.teams ?? []} />
      <Trend months={data?.turnover ?? []} />
    </section>
  )
}
