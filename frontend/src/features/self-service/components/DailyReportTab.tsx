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
      {toast && (
        <div
          className={`p-3 rounded-xl text-[13px] font-medium flex items-center gap-2 ${
            toast.type === "error"
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          <i className={toast.type === "error" ? "ri-error-warning-line" : "ri-checkbox-circle-line"} />
          <span>{toast.message}</span>
        </div>
      )}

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
