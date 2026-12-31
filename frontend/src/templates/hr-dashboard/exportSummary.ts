import type { CoreHrSummary } from './useCoreHrSummary'

/** Downloads the figures shown on the dashboard as a spreadsheet. */
export async function exportSummary(data: CoreHrSummary) {
  const XLSX = await import('xlsx')
  const book = XLSX.utils.book_new()
  const sheet = (name: string, rows: object[]) => XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), name)
  sheet('Summary', [
    { Measure: 'Active employees', Current: data.active.value, Previous: data.active.previous },
    { Measure: 'Hires', Current: data.hires.value, Previous: data.hires.previous },
    { Measure: 'Exits', Current: data.exits.value, Previous: data.exits.previous },
    { Measure: 'Open roles', Current: data.openRoles },
    { Measure: 'Renewals', Current: data.renewals },
    { Measure: 'Awaiting review', Current: data.awaitingReview },
    { Measure: 'Courses due', Current: data.coursesDue },
  ])
  sheet('Teams', data.teams.map(team => ({ Team: team.name, Employees: team.count })))
  sheet('Turnover', data.turnover.map(row => ({ Month: row.month, Rate: row.rate })))
  XLSX.writeFile(book, `people_operations_${new Date().toISOString().slice(0, 10)}.xlsx`)
}
