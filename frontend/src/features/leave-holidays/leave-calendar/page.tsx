import { CalendarHeader } from "./components/CalendarHeader";
import { CalendarStatsRow } from "./components/CalendarStatsRow";
import { CalendarFilterBar } from "./components/CalendarFilterBar";
import { MonthViewContent } from "./components/month/MonthViewContent";
import { TimelineViewContent } from "./components/timeline/TimelineViewContent";
import { AgendaViewContent } from "./components/agenda/AgendaViewContent";
import { DepartmentImpactWidget } from "./components/widgets/DepartmentImpactWidget";
import { UpcomingLeavesWidget } from "./components/widgets/UpcomingLeavesWidget";
import { LeaveCalendarModalsContainer } from "./components/modals/LeaveCalendarModalsContainer";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { useLeaveCalendar } from "./hooks/useLeaveCalendar";
import PageLoadingSkeleton from "@/components/PageLoadingSkeleton";
import { FloatingAlert } from "@/components/alerts";

export default function LeaveCalendar() {
  const c = useLeaveCalendar();

  if (c.loading) {
    return <PageLoadingSkeleton />;
  }

  if (c.isPartnerBranchBlocked) {
    return (
      <div className="min-h-screen bg-[#F8F9FB] p-3 sm:p-4 lg:p-5 font-sans">
        <CalendarHeader
          viewMode={c.viewMode}
          setViewMode={c.setViewMode}
          filteredLeaves={[]}
          month={c.month}
          year={c.year}
          onOpenQuickRequest={() => {}}
        />
        <PartnerBranchPrivacyShield
          moduleName="Leave Schedule Calendar"
          userBranchName={c.userBranchName}
          hasNoBranch={!c.userBranchId}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted p-3 sm:p-4 lg:p-5 space-y-6">
      {c.toast && <FloatingAlert variant={c.toast.type} message={c.toast.message} />}

      <CalendarHeader
        viewMode={c.viewMode}
        setViewMode={c.setViewMode}
        filteredLeaves={c.filteredLeaves}
        month={c.month}
        year={c.year}
        onOpenQuickRequest={() => c.setShowRequestModal(true)}
      />

      <CalendarStatsRow
        leavesTodayCount={c.leavesToday.length}
        approvedInMonthCount={c.approvedInMonth.length}
        totalDaysInMonth={c.totalDaysInMonth}
        pendingLeavesCount={c.pendingLeaves.length}
        month={c.month}
        onFilterStatus={c.setStatusFilter}
      />

      <CalendarFilterBar
        searchQuery={c.searchQuery}
        setSearchQuery={c.setSearchQuery}
        deptFilter={c.deptFilter}
        setDeptFilter={c.setDeptFilter}
        typeFilter={c.typeFilter}
        setTypeFilter={c.setTypeFilter}
        statusFilter={c.statusFilter}
        setStatusFilter={c.setStatusFilter}
        departments={c.departments}
      />

      {c.viewMode === "month" && (
        <MonthViewContent
          month={c.month}
          year={c.year}
          onPrevMonth={c.prevMonth}
          onNextMonth={c.nextMonth}
          onJumpToToday={c.jumpToToday}
          calCells={c.calCells}
          selectedDay={c.selectedDay}
          onSelectDay={c.setSelectedDay}
          getDayLeaves={c.getDayLeaves}
          isCurrentDayToday={c.isCurrentDayToday}
          selectedDayLeaves={c.selectedDayLeaves}
          onInspectLeave={c.setInspectLeave}
          onOpenDayLeavesModal={(day, leaves) => c.setDayLeavesModal({ day, leaves })}
          onOpenQuickRequest={() => c.setShowRequestModal(true)}
        />
      )}

      {c.viewMode === "timeline" && (
        <TimelineViewContent
          employees={c.employees}
          filteredLeaves={c.filteredLeaves}
          year={c.year}
          month={c.month}
          daysInMonth={c.calCells.filter((cell) => cell !== 0).length}
          onInspectLeave={c.setInspectLeave}
          onPrevMonth={c.prevMonth}
          onNextMonth={c.nextMonth}
          onJumpToToday={c.jumpToToday}
        />
      )}

      {c.viewMode === "agenda" && (
        <AgendaViewContent
          leaves={c.pagedAgendaLeaves}
          totalRows={c.filteredLeaves.length}
          safeAgendaPage={c.safeAgendaPage}
          totalAgendaPages={c.totalAgendaPages}
          setAgendaPage={c.setAgendaPage}
          agendaPageSize={c.agendaPageSize}
          onInspectLeave={c.setInspectLeave}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DepartmentImpactWidget departmentStats={c.departmentStats} month={c.month} />
        <UpcomingLeavesWidget upcomingLeaves={c.upcomingLeaves} onInspectLeave={c.setInspectLeave} />
      </div>

      <LeaveCalendarModalsContainer {...c} />
    </div>
  );
}
