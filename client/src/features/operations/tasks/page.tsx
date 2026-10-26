import { useState, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { toast } from "@/components/Toast";

import { useTasks } from "./hooks/useTasks";
import { TasksHeader } from "./components/TasksHeader";
import { TasksStatsCards } from "./components/TasksStatsCards";
import { TasksFilterBar } from "./components/TasksFilterBar";
import { TaskBoardView } from "./components/views/TaskBoardView";
import { TaskTableView } from "./components/views/TaskTableView";
import { TaskCalendarView } from "./components/views/TaskCalendarView";
import { TaskReportsView } from "./components/views/TaskReportsView";
import { TaskFormModal } from "./components/modals/TaskFormModal";
import { TaskDetailDrawer } from "./components/modals/TaskDetailDrawer";
import { TaskDeleteModal } from "./components/modals/TaskDeleteModal";
import { PartnerBranchPrivacyShield } from "@/components/PartnerBranchPrivacyShield";
import { exportTasksPDF, exportTasksXLSX, exportTasksCSV } from "./exportUtils";
import CheckInOutModal from "./CheckInOutModal";

export default function TasksPage() {
  const {
    isPartnerBranchBlocked, userBranchName, userBranchId, tasks, employees,
    managedEmployees, assignableEmployees, isManager, hasSubordinates, loading,
    currentEmployeeId, fetchTasks, activities, loadingActivities, fetchActivities,
    viewMode, setViewMode, search, setSearch, assigneeFilter, setAssigneeFilter,
    priorityFilter, setPriorityFilter, quickTab, setQuickTab, filteredTasks,
    stats, saving, selectedTask, setSelectedTask, editingTask, setEditingTask,
    deletingTask, setDeletingTask, showCreateModal, setShowCreateModal,
    checkInOutTask, setCheckInOutTask, handleStatusChange, handleSaveTask, handleDeleteTask,
  } = useTasks();

  const [defaultOutsideWork, setDefaultOutsideWork] = useState(false);

  // Report filters state
  const [reportDatePreset, setReportDatePreset] = useState<"all" | "today" | "week" | "month" | "custom">("month");
  const [reportDept, setReportDept] = useState("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  const departments = useMemo(() => {
    const set = new Set<string>();
    employees.forEach((e) => e.department && set.add(e.department));
    return Array.from(set).sort();
  }, [employees]);

  const reportFilteredTasks = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    return tasks.filter((t) => {
      if (reportDept !== "all") {
        const empDept = t.employees?.department;
        if (empDept !== reportDept) return false;
      }
      const taskDate = t.due_date || (t.created_at ? t.created_at.slice(0, 10) : "");
      if (reportDatePreset === "today") return taskDate === todayStr;
      if (reportDatePreset === "week") {
        if (!taskDate) return false;
        const diff = (now.getTime() - new Date(taskDate).getTime()) / (1000 * 3600 * 24);
        return diff >= 0 && diff <= 7;
      }
      if (reportDatePreset === "month") {
        return taskDate.startsWith(todayStr.slice(0, 7));
      }
      if (reportDatePreset === "custom") {
        if (customFrom && taskDate < customFrom) return false;
        if (customTo && taskDate > customTo) return false;
      }
      return true;
    });
  }, [tasks, reportDept, reportDatePreset, customFrom, customTo]);

  if (isPartnerBranchBlocked) {
    return (
      <div className="w-full min-h-screen bg-slate-50/60 p-4 sm:p-6 lg:p-8 space-y-5 font-sans">
        <TasksHeader onNewOutsideWork={() => {}} onNewTask={() => {}} />
        <PartnerBranchPrivacyShield
          moduleName="Task Management"
          userBranchName={userBranchName}
          hasNoBranch={!userBranchId}
        />
      </div>
    );
  }

  const handleCheckInOutDone = async () => {
    await fetchTasks();
    if (selectedTask) {
      const { data: fresh } = await supabase
        .from("tasks")
        .select("id, title, description, assigned_to, assigned_by, status, priority, due_date, completed_at, created_at, is_outside_work, work_status, work_checked_in_at, work_checked_out_at, work_lat, work_lng, work_accuracy_m, work_address, work_image_url, work_check_out_lat, work_check_out_lng, work_check_out_accuracy_m, work_check_out_address, work_check_out_image_url, work_media_urls, work_check_out_media_urls, employees!tasks_assigned_to_fkey(first_name, last_name, department, avatar_url, branch_id)")
        .eq("id", selectedTask.id)
        .maybeSingle();
      if (fresh) setSelectedTask(fresh as any);
    }
  };

  return (
    <div className="w-full min-h-screen bg-white dark:bg-slate-950 px-4 py-4 sm:px-6 sm:py-5 font-sans">
      <div className="space-y-4">
        <TasksHeader
          onNewOutsideWork={() => {
            setDefaultOutsideWork(true);
            setShowCreateModal(true);
          }}
          onNewTask={() => {
            setDefaultOutsideWork(false);
            setShowCreateModal(true);
          }}
        />

        {/* Operational stats cards are only shown on Board view to match the human designer mockup */}
        {viewMode === "board" && <TasksStatsCards stats={stats} />}

        <TasksFilterBar
          viewMode={viewMode}
          setViewMode={setViewMode}
          search={search}
          setSearch={setSearch}
          assigneeFilter={assigneeFilter}
          setAssigneeFilter={setAssigneeFilter}
          priorityFilter={priorityFilter}
          setPriorityFilter={setPriorityFilter}
          quickTab={quickTab}
          setQuickTab={setQuickTab}
          employees={managedEmployees || employees}
          isManager={isManager}
          hasSubordinates={hasSubordinates}
          reportDatePreset={reportDatePreset}
          onReportDatePresetChange={setReportDatePreset}
          customFrom={customFrom}
          onCustomFromChange={setCustomFrom}
          customTo={customTo}
          onCustomToChange={setCustomTo}
          reportDept={reportDept}
          onReportDeptChange={setReportDept}
          departments={departments}
          onExportPDF={() => exportTasksPDF(reportFilteredTasks, "workforce_tasks_report.pdf")}
          onExportExcel={() => exportTasksXLSX(reportFilteredTasks, "workforce_tasks_report.xlsx")}
          onExportCSV={() => exportTasksCSV(reportFilteredTasks, "workforce_tasks_report.csv")}
        />

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <div className="w-8 h-8 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-xs font-semibold text-gray-500">Loading tasks &amp; field records...</p>
          </div>
        ) : viewMode === "board" ? (
          <TaskBoardView
            tasks={filteredTasks}
            onSelect={setSelectedTask}
            onEdit={setEditingTask}
            onDelete={setDeletingTask}
            onStatusChange={handleStatusChange}
            onCheckInOut={(task, mode) => setCheckInOutTask({ task, mode })}
            onQuickCreate={() => {
              setDefaultOutsideWork(false);
              setShowCreateModal(true);
            }}
          />
        ) : viewMode === "list" ? (
          <TaskTableView
            tasks={filteredTasks}
            onSelect={setSelectedTask}
            onEdit={setEditingTask}
            onDelete={setDeletingTask}
            onStatusChange={handleStatusChange}
          />
        ) : viewMode === "calendar" ? (
          <TaskCalendarView
            tasks={filteredTasks}
            onSelect={setSelectedTask}
          />
        ) : (
          <TaskReportsView
            tasks={reportFilteredTasks}
            onSelectTask={setSelectedTask}
          />
        )}
      </div>

      {/* Mobile Floating Action Button (FAB) */}
      <button
        onClick={() => {
          setDefaultOutsideWork(false);
          setShowCreateModal(true);
        }}
        className="fixed bottom-6 right-5 z-40 w-13 h-13 rounded-full bg-[#253C7D] text-white flex items-center justify-center shadow-xl active:scale-95 transition-transform md:hidden cursor-pointer hover:bg-[#1E3064]"
        title="Create New Task"
      >
        <i className="ri-add-line text-2xl font-bold" />
      </button>

      {(showCreateModal || editingTask) && (
        <TaskFormModal
          editingTask={editingTask}
          employees={assignableEmployees || employees}
          currentEmployeeId={currentEmployeeId}
          saving={saving}
          onSave={handleSaveTask}
          defaultOutsideWork={defaultOutsideWork}
          onClose={() => {
            setShowCreateModal(false);
            setEditingTask(null);
            setDefaultOutsideWork(false);
          }}
        />
      )}

      <TaskDetailDrawer
        task={selectedTask}
        activities={activities}
        loadingActivities={loadingActivities}
        onFetchActivities={fetchActivities}
        onClose={() => setSelectedTask(null)}
        onEdit={setEditingTask}
        onDelete={setDeletingTask}
        onStatusChange={handleStatusChange}
        onCheckInOut={(task, mode) => setCheckInOutTask({ task, mode })}
      />

      <TaskDeleteModal
        task={deletingTask}
        onConfirm={handleDeleteTask}
        onCancel={() => setDeletingTask(null)}
      />

      {checkInOutTask && (
        <CheckInOutModal
          taskId={checkInOutTask.task.id}
          employeeId={currentEmployeeId || checkInOutTask.task.assigned_to}
          task={checkInOutTask.task}
          mode={checkInOutTask.mode}
          onDone={handleCheckInOutDone}
          onClose={() => setCheckInOutTask(null)}
          showToast={(type, msg) => toast(type === "error" ? "Error" : "Success", msg, type as any)}
        />
      )}
    </div>
  );
}
