import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect } from "react";
import { SelfServiceLoadingSkeleton } from "../components/SelfServiceLoadingSkeleton";
import { useSearchParams } from "react-router-dom";
import { useSelfServiceData } from "../hooks/useSelfServiceData";
import { useCheckInData } from "../hooks/useCheckInData";
import { TabsNav } from "../components/TabsNav";
import { TabContent } from "../components/TabContent";
import { MobilePresenceAttendance } from "../components/MobilePresenceAttendance";
import { DesktopSelfServiceView } from "../components/DesktopSelfServiceView";
import { AttendanceToast } from "../components/attendance/AttendanceToast";
import { isPhoneSyntheticEmail, syntheticEmailToPhone, formatDisplayPhone } from "@/lib/phoneUtils";
import { formatKhmerFullName } from "@/shared/lib/employeeName";

export default function SelfServicePage() {
  const $ui = useAppUiText();
  const [searchParams] = useSearchParams();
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
    pendingLeaveCount,
    unreadCount,
  } = useSelfServiceData();

  const [mobileViewMode, setMobileViewMode] = useState<"presence" | "tab">("presence");
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    const tabParam = searchParams.get("tab");
    if (tabParam) {
      setMobileViewMode("tab");
    } else {
      setMobileViewMode("presence");
    }
  }, [searchParams]);

  const employeeName = selectedEmployee ? formatKhmerFullName(selectedEmployee) : "";

  const checkInData = useCheckInData({
    employeeId: selectedEmployee?.id || "",
    employeeName,
    autoStart: quickCheckIn,
    autoCheckOut: quickCheckOut,
  });

  if (loading) {
    return <SelfServiceLoadingSkeleton />;
  }

  if (noOwnRecord) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4 sm:p-6">
        <div className="text-center max-w-sm bg-card p-6 rounded-xl border border-border shadow-2xs">
          <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mx-auto mb-3 text-muted-foreground">
            <i className="ri-user-search-line text-2xl" />
          </div>
          <h2 className="text-base font-bold text-foreground">{$ui("No employee record found")}</h2>
          <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{$ui("We couldn't find an employee profile matching your account")}{" "}
            {isPhoneSyntheticEmail(user?.email)
              ? $ui("phone number ({{value0}})", { value0: (formatDisplayPhone(syntheticEmailToPhone(user?.email))) })
              : $ui("email ({{value0}})", { value0: (user?.email) })}{$ui(". Please ask HR to link your employee profile.")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-w-0 bg-background p-4 sm:p-6 lg:p-8 font-sans">
      {/* Attendance status notification */}
      {checkInData.toast && (
        <AttendanceToast toast={checkInData.toast} onClose={checkInData.clearToast} />
      )}

      {/* Mobile View: Presence Structure (< md) */}
      {isMobile && (
        <div className="block md:hidden max-w-xl mx-auto space-y-5">
          {/* The presence home opens with the blue hero banner, so the page title shows only on tabs. */}
          {!(selectedEmployee && mobileViewMode === "presence") && (
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">{$ui("Employee Self-Service")}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{employeeName}</p>
            </div>
          )}
          {selectedEmployee && mobileViewMode === "presence" ? (
            <MobilePresenceAttendance
              employee={selectedEmployee}
              managerName={managerName}
              activeTab={activeTab}
              setActiveTab={(tab) => {
                setActiveTab(tab);
                setMobileViewMode("tab");
              }}
              unreadCount={unreadCount}
              pendingLeaveCount={pendingLeaveCount}
              checkInData={checkInData}
            />
          ) : (
            <div className="space-y-4">
              {/* Tab Navigation Strip */}
              <TabsNav activeTab={activeTab} onTabChange={setActiveTab} />

              {/* Tab Content Container */}
              <div id="self-service-content" className="bg-card border border-border rounded-xl shadow-sm p-4">
                {selectedEmployee && (
                  <TabContent
                    activeTab={activeTab}
                    employee={selectedEmployee}
                    employeeName={employeeName}
                    quickCheckIn={quickCheckIn}
                    quickCheckOut={quickCheckOut}
                    checkInData={checkInData}
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Desktop View (>= md) */}
      {!isMobile && (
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
      )}
    </div>
  );
}
