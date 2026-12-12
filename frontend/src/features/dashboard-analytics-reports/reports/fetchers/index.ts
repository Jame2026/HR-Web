import type { ReportResult } from "./reportTypes";
import { fetchLeaveReport, fetchPayrollReport, fetchHeadcountReport } from "./hrFetchers";
import { fetchShiftsReport } from "./shiftFetchers";
import { fetchDailyLogsReport, fetchMeetingRoomsReport } from "./operationsFetchers";
import { fetchExpensesReport, fetchHireReport } from "./financeFetchers";
import { fetchOnboardingReport, fetchOnboardingTasksReport } from "./onboardingFetchers";
import { fetchAttendanceReport, fetchAttendanceSummaryReport } from "./attendanceFetchers";

export type { ReportResult } from "./reportTypes";

export {
  fetchLeaveReport,
  fetchPayrollReport,
  fetchHeadcountReport,
  fetchShiftsReport,
  fetchDailyLogsReport,
  fetchMeetingRoomsReport,
  fetchExpensesReport,
  fetchHireReport,
  fetchOnboardingReport,
  fetchOnboardingTasksReport,
  fetchAttendanceReport,
  fetchAttendanceSummaryReport,
};
