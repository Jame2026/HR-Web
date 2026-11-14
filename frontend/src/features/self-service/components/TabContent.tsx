import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../types";
import type { CheckInDataReturn } from "../hooks/useCheckInData";
import { SelfServiceBenefitsTab, SelfServicePayslipTab } from "@/features/payroll-finance";
import CheckInTab from "./CheckInTab";
import AttendanceTab from "./AttendanceTab";
import DailyReportTab from "./DailyReportTab";

interface Props {
  activeTab: string;
  employee: NonNullable<Employee>;
  employeeName: string;
  quickCheckIn: boolean;
  quickCheckOut: boolean;
  checkInData?: CheckInDataReturn;
}

export function TabContent({ activeTab, employee, employeeName, quickCheckIn, quickCheckOut, checkInData }: Props) {
  const $ui = useAppUiText();
  return (
    <>
      {activeTab === "payslips" && (
        <SelfServicePayslipTab employeeId={employee.id} employeeName={employeeName} />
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
        <div className="p-8 text-center bg-white rounded-2xl border border-border space-y-3">
          <i className="ri-flight-takeoff-line text-3xl text-primary dark:text-sky-400" />
          <h3 className="text-sm font-bold text-foreground">{$ui("Working Outside & Missions has moved")}</h3>
          <p className="text-xs text-muted-foreground">{$ui("Working Outside is now unified under the dedicated Missions module.")}</p>
          <a href="/missions" className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-semibold">
            <span>{$ui("Open Missions & Outside Work")}</span>
            <i className="ri-arrow-right-line" />
          </a>
        </div>
      )}
      {activeTab === "daily-report" && (
        <DailyReportTab employeeId={employee.id} />
      )}
      {activeTab === "benefits" && (
        <SelfServiceBenefitsTab employeeId={employee.id} />
      )}
    </>
  );
}
