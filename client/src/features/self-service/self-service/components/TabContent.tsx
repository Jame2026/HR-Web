import type { Employee } from "../types";
import type { CheckInDataReturn } from "../hooks/useCheckInData";
import PayslipTab from "./PayslipTab";
import BenefitsTab from "./BenefitsTab";
import CheckInTab from "./CheckInTab";
import AttendanceTab from "./AttendanceTab";
import DailyReportTab from "./DailyReportTab";
import WorkOutsideTab from "./WorkOutsideTab";

interface Props {
  activeTab: string;
  employee: NonNullable<Employee>;
  employeeName: string;
  quickCheckIn: boolean;
  quickCheckOut: boolean;
  checkInData?: CheckInDataReturn;
}

export function TabContent({ activeTab, employee, employeeName, quickCheckIn, quickCheckOut, checkInData }: Props) {
  return (
    <>
      {activeTab === "payslips" && (
        <PayslipTab employeeId={employee.id} employeeName={employeeName} />
      )}
      {activeTab === "attendance" && (
        <AttendanceTab employeeId={employee.id} employee={employee} />
      )}
      {activeTab === "checkin" && (
        <CheckInTab
          employeeId={employee.id}
          employeeName={employeeName}
          autoStart={quickCheckIn}
          autoCheckOut={quickCheckOut}
          checkInData={checkInData}
        />
      )}
      {activeTab === "work-outside" && (
        <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <i className="ri-flight-takeoff-line text-3xl text-[#253C7D] dark:text-sky-400" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">Working Outside &amp; Missions has moved</h3>
          <p className="text-xs text-slate-500">Working Outside is now unified under the dedicated Missions module.</p>
          <a href="/missions" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#253C7D] text-white rounded-xl text-xs font-semibold">
            <span>Open Missions &amp; Outside Work</span>
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      )}
      {activeTab === "daily-report" && (
        <DailyReportTab employeeId={employee.id} />
      )}
      {activeTab === "benefits" && (
        <BenefitsTab employeeId={employee.id} />
      )}
    </>
  );
}
