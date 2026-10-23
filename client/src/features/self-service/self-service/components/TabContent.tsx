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
        <WorkOutsideTab employeeId={employee.id} />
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
