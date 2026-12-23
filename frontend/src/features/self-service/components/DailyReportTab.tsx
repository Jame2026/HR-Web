import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { DailyReportSummaryCards } from "./daily-report/DailyReportSummaryCards";
import { DailyReportToolbar } from "./daily-report/DailyReportToolbar";
import { DailyReportModal } from "./daily-report/DailyReportModal";
import { useDailyReport } from "./daily-report/useDailyReport";
import {
  DailyReportDayView,
  DailyReportWeekView,
  DailyReportMonthView,
  DailyReportYearView,
} from "./daily-report/DailyReportViews";
import { FloatingAlert } from "@/components/alerts";

interface Props {
  employeeId: string;
}

export default function DailyReportTab({ employeeId }: Props) {
  const $ui = useAppUiText();
  const {
    logs,
    loading,
    view,
    setView,
    anchor,
    setAnchor,
    shift,
    toast,
    showModal,
    setShowModal,
    editingLog,
    form,
    setForm,
    saving,
    openAdd,
    openEdit,
    handleSave,
    handleDelete,
    todayLogs,
    todayHours,
    weekDays,
    weekLogs,
    weekHours,
    dayLogs,
    monthDays,
    monthSummary,
  } = useDailyReport(employeeId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <i className="ri-loader-4-line text-2xl animate-spin mr-2" />{$ui("Loading reports...")}</div>
    );
  }

  return (
    <div className="space-y-4">
      {toast && <FloatingAlert variant={toast.type === "error" ? "error" : "success"} message={toast.message} />}

      {/* Summary KPI Cards */}
      <DailyReportSummaryCards
        todayCount={todayLogs.length}
        todayHours={todayHours}
        weekCount={weekLogs.length}
        weekHours={weekHours}
      />

      {/* Toolbar & View Toggles */}
      <DailyReportToolbar
        view={view}
        setView={setView}
        anchor={anchor}
        shift={shift}
        setAnchor={setAnchor}
        weekDays={weekDays}
        openAdd={() => openAdd()}
      />

      {/* Day View */}
      {view === "day" && <DailyReportDayView dayLogs={dayLogs} onEdit={openEdit} />}

      {/* Week View */}
      {view === "week" && (
        <DailyReportWeekView
          weekDays={weekDays}
          logs={logs}
          onAdd={openAdd}
          onEdit={openEdit}
        />
      )}

      {/* Month View */}
      {view === "month" && (
        <DailyReportMonthView
          monthDays={monthDays}
          logs={logs}
          onEdit={openEdit}
        />
      )}

      {/* Year View */}
      {view === "year" && <DailyReportYearView monthSummary={monthSummary} />}

      {/* Add / Edit Modal */}
      <DailyReportModal
        showModal={showModal}
        setShowModal={setShowModal}
        saving={saving}
        editingLog={editingLog}
        form={form}
        setForm={setForm}
        handleSave={handleSave}
        handleDelete={handleDelete}
      />
    </div>
  );
}
