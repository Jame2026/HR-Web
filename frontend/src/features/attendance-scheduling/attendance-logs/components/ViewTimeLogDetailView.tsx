import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, memo } from "react";
import type { AttendanceRecord } from "../types";
import { formatTime } from "../constants";
import { fetchEmployeeById } from "@/features/employees-hr";
import { TimeLogEmployeeInfoSection } from "./TimeLogEmployeeInfoSection";
import { TimeLogRecordInfoSection } from "./TimeLogRecordInfoSection";
import { AttendanceDayReview } from "@/features/self-service/components/attendance/detail/AttendanceDayReview";
import type { BranchGeofence } from "@/features/self-service/types";

interface ViewTimeLogDetailViewProps {
  record: AttendanceRecord;
  onBack: () => void;
  onEdit?: (record: AttendanceRecord) => void;
  onDelete?: (id: number) => void;
}

function formatDMY(dateStr?: string | null): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export const ViewTimeLogDetailView = memo(function ViewTimeLogDetailView({
  record: r,
  onBack,
  onEdit,
  onDelete,
}: ViewTimeLogDetailViewProps) {
  const $ui = useAppUiText();
  const [showSalary, setShowSalary] = useState(false);
  const [empDetail, setEmpDetail] = useState<any>(null);
  const [officeLoading, setOfficeLoading] = useState(Boolean(r.employee_id));

  const emp = r.employees;

  useEffect(() => {
    let isMounted = true;
    if (r.employee_id) {
      fetchEmployeeById(r.employee_id)
        .then((data) => {
          if (isMounted && data) setEmpDetail(data);
        })
        .finally(() => {
          if (isMounted) setOfficeLoading(false);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [r.employee_id]);

  const site =
    r.work_location?.name ||
    empDetail?.site ||
    empDetail?.working_location ||
    emp?.site ||
    (emp?.branches as any)?.name ||
    "HBHQ";

  const rawJoinDate = empDetail?.join_date || empDetail?.start_date || (emp as any)?.join_date || (emp as any)?.start_date;
  const joiningDate = rawJoinDate ? formatDMY(rawJoinDate) : "—";
  const formattedLogDate = formatDMY(r.date);
  const punchInTime = r.clock_in ? formatTime(r.clock_in) : null;
  const punchOutTime = r.clock_out ? formatTime(r.clock_out) : null;
  const deviceName = r.work_location?.name || (r as any).device_name || site;
  const officeSource = empDetail?.work_locations || empDetail?.branches || r.work_location;
  const office: BranchGeofence = {
    name: officeSource?.name || site,
    latitude: officeSource?.latitude ?? null,
    longitude: officeSource?.longitude ?? null,
    geofence_radius_m: officeSource?.geofence_radius_m ?? 100,
    work_start_time: officeSource?.work_start_time ?? null,
    work_end_time: officeSource?.work_end_time ?? null,
  };

  return (
    <div className="attendance-hub min-h-screen bg-[#F8F9FB] dark:bg-slate-950 p-4 sm:p-6 lg:p-8 font-sans space-y-6">
      {/* Top Header Row */}
      <div className="flex items-center justify-between gap-3 pb-2 border-b border-border">
        <h1 className="min-w-0 truncate text-lg sm:text-2xl font-bold text-foreground tracking-tight">{$ui("View Time Log Detail")}</h1>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-accent border border-border text-foreground text-xs font-bold rounded-lg shadow-2xs transition-colors cursor-pointer"
        >
          <i className="ri-arrow-left-line text-sm" />
          <span>{$ui("Back")}</span>
        </button>
      </div>

      {/* SECTION 1: EMPLOYEE INFO */}
      <TimeLogEmployeeInfoSection
        empDetail={empDetail}
        emp={emp}
        site={site}
        joiningDate={joiningDate}
        showSalary={showSalary}
        setShowSalary={setShowSalary}
      />

      {/* SECTION 2: TIME LOG INFO */}
      <TimeLogRecordInfoSection
        record={r}
        deviceName={deviceName}
        site={site}
        formattedLogDate={formattedLogDate}
        punchInTime={punchInTime}
        punchOutTime={punchOutTime}
      />

      <div className="border-t border-border pt-6">
        <AttendanceDayReview
          date={r.date}
          record={r}
          office={office}
          mapLoading={officeLoading}
          hideTimeline
        />
      </div>
    </div>
  );
});
