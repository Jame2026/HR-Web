/** Server copy of the client's calcOvertimeHours: daily minutes (crossing midnight allowed) times inclusive days. */
export function calcOvertimeHours(fromDate: string, toDate: string, timeIn: string, timeOut: string, breakMinutes = 0): number {
  const [inH, inM] = timeIn.slice(0, 5).split(':').map(Number);
  const [outH, outM] = timeOut.slice(0, 5).split(':').map(Number);
  if ([inH, inM, outH, outM].some((value) => Number.isNaN(value))) return 0;
  let dailyMinutes = outH * 60 + outM - (inH * 60 + inM) - breakMinutes;
  if (dailyMinutes < 0) dailyMinutes += 24 * 60;
  const days = Math.max(1, Math.round(Math.max(0, Date.parse(toDate) - Date.parse(fromDate)) / 86_400_000) + 1);
  return Number((Math.max(0, dailyMinutes * days) / 60).toFixed(2));
}
