import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { useCreateWorkingOutsideForm } from "./hooks/useCreateWorkingOutsideForm";
import { WorkingOutsideEmployeeCard } from "./components/working-outside/WorkingOutsideEmployeeCard";
import { WorkingOutsideFormFields } from "./components/working-outside/WorkingOutsideFormFields";

const field =
  "w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-primary";
const row = "grid grid-cols-1 sm:grid-cols-12 gap-3 items-center";
const label = "sm:col-span-2 sm:text-right font-medium text-foreground text-xs";
const control = "sm:col-span-10";

export default function CreateWorkingOutsidePage() {
  const $ui = useAppUiText();
  const {
    isRequest,
    lockRequestAssignee,
    employees,
    loading,
    title,
    setTitle,
    description,
    setDescription,
    priority,
    setPriority,
    assigneeId,
    department,
    startDate,
    setStartDate,
    dueDate,
    setDueDate,
    location,
    setLocation,
    attachment,
    setAttachment,
    subtasks,
    setSubtasks,
    newSubtask,
    setNewSubtask,
    showSubtask,
    setShowSubtask,
    saving,
    showSalary,
    setShowSalary,
    selectedEmployee,
    selectedName,
    avatarStyle,
    supervisorName,
    headOfDepartmentName,
    attachmentInput,
    loadEmployees,
    selectAssignee,
    addSubtask,
    submit,
    navigate,
  } = useCreateWorkingOutsideForm();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-6">
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <h1 className="text-xl font-normal text-foreground tracking-tight">
          {isRequest ? $ui("Working Outside Request") : $ui("Create Working Outside")}
        </h1>
        <button
          type="button"
          onClick={() => navigate("/working-outside")}
          className="inline-flex items-center gap-1.5 px-3 py-1 bg-muted hover:bg-slate-200 dark:bg-slate-800 text-foreground text-xs font-medium rounded border border-input/80 cursor-pointer"
        >
          <i className="ri-arrow-left-line text-sm" />{$ui("Back")}</button>
      </div>

      <form
        onSubmit={submit}
        className="space-y-8 bg-white border border-border rounded-lg p-6 sm:p-8 shadow-xs"
      >
        {/* TASK INFO */}
        <WorkingOutsideFormFields
          title={title}
          setTitle={setTitle}
          description={description}
          setDescription={setDescription}
          priority={priority}
          setPriority={setPriority}
          startDate={startDate}
          setStartDate={setStartDate}
          dueDate={dueDate}
          setDueDate={setDueDate}
          location={location}
          setLocation={setLocation}
          subtasks={subtasks}
          setSubtasks={setSubtasks}
          newSubtask={newSubtask}
          setNewSubtask={setNewSubtask}
          showSubtask={showSubtask}
          setShowSubtask={setShowSubtask}
          onAddSubtask={addSubtask}
          attachment={attachment}
          setAttachment={setAttachment}
          attachmentInputRef={attachmentInput}
        />

        {/* ASSIGNMENT INFO */}
        <section className="space-y-4 pt-6 border-t border-border">
          <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ASSIGNMENT INFO")}</h2>

          <div className={row}>
            <label className={label}>{$ui("Assignee")}<span className="text-rose-500">*</span>
            </label>
            <div className={control}>
              {lockRequestAssignee ? (
                <div className="flex items-center gap-3 px-3.5 py-2.5 bg-muted rounded-xl text-xs">
                  <div
                    className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-[11px] text-white shrink-0"
                    style={{ backgroundColor: avatarStyle.bg }}
                  >
                    {$ui(selectedName.slice(0, 2).toUpperCase())}
                  </div>
                  <span className="font-semibold text-foreground">{selectedName}</span>
                </div>
              ) : (
                <select
                  required
                  value={assigneeId}
                  onFocus={loadEmployees}
                  onChange={(e) => selectAssignee(e.target.value)}
                  className={field}
                >
                  <option value="">{loading ? $ui("Loading directory...") : $ui("Select Employee")}</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.display_name || emp.full_name || $ui("{{value0}} {{value1}}", { value0: (emp.last_name), value1: (emp.first_name) })} ({emp.employee_code || "—"})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Employee Card */}
          <WorkingOutsideEmployeeCard
            selectedEmployee={selectedEmployee}
            supervisorName={supervisorName}
            headOfDepartmentName={headOfDepartmentName}
          />

          <div className={row}>
            <label className={label}>{$ui("Department")}</label>
            <div className={control}>
              <input disabled value={department || "—"} className={`${field} bg-muted cursor-not-allowed`} />
            </div>
          </div>
        </section>

        {/* Form Actions */}
        <div className="pt-6 border-t border-border flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate("/working-outside")}
            className="px-4 py-2 border border-input text-foreground text-xs font-semibold rounded-lg hover:bg-accent cursor-pointer"
          >{$ui("Cancel")}</button>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2 bg-primary hover:bg-[#1E3066] text-primary-foreground text-xs font-semibold rounded-lg shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? $ui("Saving...") : isRequest ? $ui("Submit Request") : $ui("Create Task")}
          </button>
        </div>
      </form>
    </div>
  );
}
