import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { useAdminDashboard } from "../hooks/useAdminDashboard";

const series = [
  { key: "present", label: "Present", color: "#10B981" },
  { key: "leave", label: "On Leave", color: "#F59E0B" },
  { key: "absent", label: "Absent", color: "#F87171" },
] as const;

type Props = { data: ReturnType<typeof useAdminDashboard>; locale: string };

export function DashboardCharts({ data, locale }: Readonly<Props>) {
  const { currentYear, year, chooseYear, summary } = data;
  const labels = Array.from({ length: 12 }, (_, index) =>
    new Date(year, index, 1).toLocaleString(locale, { month: "short" }).replace("Sept", "Sep"));
  const months = data.series?.months.map(row => ({ ...row, label: labels[row.month] }));
  const counts = labels.map((label, index) => ({
    label, total: index === Number(data.today.slice(5, 7)) - 1 ? summary?.employees : null,
  }));
  const axis = { tickLine: false, axisLine: false, tick: { fill: "#374151", fontSize: 11 } };
  const empty = data.loading ? "Loading…" : "Data unavailable";
  return (
    <div className="hr-charts">
      <section>
        <header><h2>Attendance &amp; Leave Trends</h2>
          <select value={year} aria-label="Attendance year" onChange={event => chooseYear(Number(event.target.value))}>
            {Array.from({ length: 6 }, (_, i) => <option key={currentYear - i}>{currentYear - i}</option>)}
          </select>
        </header>
        <div className="hr-legend">{series.map(item => <span key={item.key}><i style={{ background: item.color }} />{item.label}</span>)}</div>
        {months && !data.series?.empty ? (
          <div className="hr-plot">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={months} margin={{ top: 10, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#e5e7eb" />
                <XAxis {...axis} dataKey="label" interval={0} height={32} />
                <YAxis {...axis} allowDecimals={false} width={45} />
                <Tooltip cursor={{ fill: "#f5f6f8" }} />
                {series.map(item => <Bar key={item.key} dataKey={item.key} name={item.label} stackId="attendance"
                  fill={item.color} isAnimationActive={false} radius={[3, 3, 0, 0]} maxBarSize={34} />)}
              </BarChart>
            </ResponsiveContainer>
            <table className="sr-only"><caption>Monthly attendance records for {year}</caption>
              <thead><tr><th>Month</th>{series.map(item => <th key={item.key}>{item.label}</th>)}</tr></thead>
              <tbody>{months.map(row => <tr key={row.month}><th>{row.label}</th><td>{row.present}</td><td>{row.leave}</td><td>{row.absent}</td></tr>)}</tbody>
            </table>
          </div>
        ) : <p className="hr-empty">{data.series?.empty ? "No attendance records for this year" : empty}</p>}
      </section>
      <section>
        <header><h2>Headcount Trend</h2></header>
        {summary?.employees != null ? <>
          <p className="hr-caption">Current month only · {summary.employees.toLocaleString(locale)} active</p>
          <div className="hr-plot">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={counts} margin={{ top: 10, right: 12, left: -4, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#e5e7eb" />
                <XAxis {...axis} dataKey="label" angle={-45} textAnchor="end" height={46} interval={0} tick={{ fontSize: 10, fill: "#374151" }} />
                <YAxis {...axis} allowDecimals={false} width={38} />
                <Tooltip cursor={{ fill: "#f5f6f8" }} />
                <Bar dataKey="total" name="Active employees" fill="#10B981" isAnimationActive={false} radius={[3, 3, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </> : <p className="hr-empty">{empty}</p>}
      </section>
      <section>
        <header><h2>Leave Usage</h2></header>
        <div className="hr-usage">
          {["0–25%", "26–50%", "51–75%", "76–100%"].map(label =>
            <div key={label}>{label} used<span aria-hidden="true" /><span className="sr-only">Unavailable</span></div>)}
          <p>Usage distribution unavailable</p>
        </div>
      </section>
    </div>
  );
}
