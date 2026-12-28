const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function Distribution() {
  return (
    <article className="chr-panel chr-chart">
      <h2>Workforce by Team</h2>
      <div className="chr-distribution">
        <div className="chr-donut" role="img" aria-label="Team shares: Product 38%, Operations 21%, Sales 16%, Support 12%, Finance 8%, People 5%" />
      </div>
    </article>
  )
}

const curve = 'M0 120 C50 120 50 100 100 100 S150 130 200 130 S250 90 300 90 S350 40 400 40 S450 70 500 70 S550 105 600 105 S650 85 700 85 S750 60 800 60 S850 110 900 110 S950 140 1000 140 S1050 120 1100 120'

function Trend() {
  return (
    <article className="chr-panel chr-chart">
      <h2>Monthly Turnover (12 Months)</h2>
      <div className="chr-trend" role="img" aria-label="Monthly turnover fluctuates between 0.6% and 1.6%, ending at 0.8% in December.">
        <div className="chr-plot">
          {[2, 1.5, 1, 0.5, 0].map(value => (
            <div className="chr-gridline" key={value}><span>{value}%</span></div>
          ))}
          <svg viewBox="0 0 1100 200" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id="chr-turnover-fill" x2="0" y2="1">
                <stop stopColor="#ffad16" stopOpacity=".18" />
                <stop offset="1" stopColor="#ffad16" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path fill="url(#chr-turnover-fill)" d={`${curve} V200 H0Z`} />
            <path d={curve} fill="none" stroke="#f59d00" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="chr-months">{months.map(month => <span key={month}>{month}</span>)}</div>
        </div>
      </div>
    </article>
  )
}

export function Analytics() {
  return <section className="chr-analytics" aria-label="Workforce analytics"><Distribution /><Trend /></section>
}
