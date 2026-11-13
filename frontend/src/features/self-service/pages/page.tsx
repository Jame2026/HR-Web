import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { useSelfServiceData } from "../hooks/useSelfServiceData";
import { useCheckInData } from "../hooks/useCheckInData";
import { DesktopSelfServiceView } from "../components/DesktopSelfServiceView";
import { AttendanceToast } from "../components/attendance/AttendanceToast";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

export default function SelfServicePage() {
  const {
    selectedEmployee,
    activeTab,
    setActiveTab,
    quickCheckIn,
    quickCheckOut,
    loading,
    noOwnRecord,
    managerName,
    todayAttendance,
    user,
  } = useSelfServiceData();

  const employeeName = selectedEmployee ? formatKhmerFullName(selectedEmployee) : "";

  const checkInData = useCheckInData({
    employeeId: selectedEmployee?.id || "",
    employeeName,
    autoStart: quickCheckIn,
    autoCheckOut: quickCheckOut,
  });

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (noOwnRecord) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] dark:bg-slate-950 flex items-center justify-center p-4 sm:p-6">
        <div className="text-center max-w-sm bg-white dark:bg-slate-900 p-6 rounded-xl border border-slate-200/80 dark:border-slate-800 shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-3 text-slate-500 dark:text-slate-400">
            <i className="ri-user-search-line text-2xl" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">No employee record found</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
            We couldn't find an employee profile matching your account{" "}
            {isPhoneSyntheticEmail(user?.email)
              ? `phone number (${formatDisplayPhone(syntheticEmailToPhone(user?.email))})`
              : `email (${user?.email})`}. Please ask HR to link your employee profile.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-slate-950 px-3 sm:px-6 lg:px-8 pt-4 md:pt-8 pb-24 font-sans">
      {/* Attendance status notification */}
      {checkInData.toast && (
        <AttendanceToast toast={checkInData.toast} onClose={checkInData.clearToast} />
      )}

      {/* Main Self-Service Hub */}
      <DesktopSelfServiceView
        selectedEmployee={selectedEmployee}
        employeeName={employeeName}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        managerName={managerName}
        todayAttendance={todayAttendance}
        quickCheckIn={quickCheckIn}
        quickCheckOut={quickCheckOut}
        checkInData={checkInData}
      />
    </div>
  );
}
