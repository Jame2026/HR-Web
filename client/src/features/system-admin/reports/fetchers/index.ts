import type { ReportConfig } from "../types";
import type { ReportResult } from "./reportTypes";
import { fetchLeaveReport, fetchPayrollReport, fetchHeadcountReport } from "./hrFetchers";
import { fetchShiftsReport } from "./shiftFetchers";
import { fetchDailyLogsReport, fetchMeetingRoomsReport } from "./operationsFetchers";
import { fetchExpensesReport, fetchHireReport } from "./financeFetchers";
import { fetchOnboardingReport, fetchOnboardingTasksReport } from "./onboardingFetchers";
import { fetchAttendanceReport, fetchAttendanceSummaryReport } from "./attendanceFetchers";

export type { ReportResult } from "./reportTypes";

export type ReportFetcher = (config: ReportConfig) => Promise<ReportResult>;

export const REPORT_FETCHERS: Record<string, ReportFetcher> = {
  leave: fetchLeaveReport,
  payroll: fetchPayrollReport,
  headcount: fetchHeadcountReport,
  expenses: fetchExpensesReport,
  hire: fetchHireReport,
  "daily-logs": fetchDailyLogsReport,
  attendance: fetchAttendanceReport,
  "attendance-summary": fetchAttendanceSummaryReport,
  "meeting-rooms": fetchMeetingRoomsReport,
  shifts: fetchShiftsReport,
  onboarding: fetchOnboardingReport,
  "onboarding-tasks": fetchOnboardingTasksReport,
};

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
