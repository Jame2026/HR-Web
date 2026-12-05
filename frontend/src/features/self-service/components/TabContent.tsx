import { useUiText as useAppUiText } from "@/hooks/useUiText";
import type { Employee } from "../types";
import type { CheckInDataReturn } from "../hooks/useCheckInData";
import { SelfServiceBenefitsTab } from "@/features/payroll-finance";
import { ModuleComingSoon } from "@/shared/components/ui/ModuleComingSoon";
import CheckInTab from "./CheckInTab";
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
        <ModuleComingSoon
          embedded
          icon="ri-file-list-3-line"
          titleKey="My Payroll"
        />
      )}
      {activeTab === "attendance" && (
        <div className="space-y-6">
          <CheckInTab
            employeeId={employee.id}
            employeeName={employeeName}
            autoStart={quickCheckIn}
            autoCheckOut={quickCheckOut}
            checkInData={checkInData}
          />
        </div>
      )}
      {activeTab === "work-outside" && (
        <div className="p-8 text-center bg-card rounded-2xl border border-border space-y-3">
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
