import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TaskOutsideWorkSection } from "@/features/working-outside/shared/components/modals/TaskOutsideWorkSection";
import type { LocationData } from "@/features/working-outside/shared/components/modals/TaskOutsideWorkMissionForm";
import type { SubtaskItem, Task } from "@/features/missions";

interface WorkingOutsideFormFieldsProps {
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  priority: Task["priority"];
  setPriority: (v: Task["priority"]) => void;
  startDate: string;
  setStartDate: (v: string) => void;
  dueDate: string;
  setDueDate: (v: string) => void;
  location: LocationData | null;
  setLocation: (loc: LocationData | null) => void;
  subtasks: SubtaskItem[];
  setSubtasks: React.Dispatch<React.SetStateAction<SubtaskItem[]>>;
  newSubtask: string;
  setNewSubtask: (v: string) => void;
  showSubtask: boolean;
  setShowSubtask: (v: boolean) => void;
  onAddSubtask: () => void;
  attachment: File | null;
  setAttachment: (f: File | null) => void;
  attachmentInputRef: React.RefObject<HTMLInputElement>;
}

const field =
  "w-full px-3.5 py-2.5 bg-muted border border-border rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-primary";
const row = "grid grid-cols-1 sm:grid-cols-12 gap-3 items-center";
const label = "sm:col-span-2 sm:text-right font-medium text-foreground text-xs";
const control = "sm:col-span-10";

export const WorkingOutsideFormFields: React.FC<WorkingOutsideFormFieldsProps> = ({
  title,
  setTitle,
  description,
  setDescription,
  priority,
  setPriority,
  startDate,
  setStartDate,
  dueDate,
  setDueDate,
  location,
  setLocation,
  subtasks,
  setSubtasks,
  newSubtask,
  setNewSubtask,
  showSubtask,
  setShowSubtask,
  onAddSubtask,
  attachment,
  setAttachment,
  attachmentInputRef,
}) => {
  const $ui = useAppUiText();
  return (
    <>
      {/* TASK INFO */}
      <section className="space-y-4">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("TASK INFO")}</h2>
        <div className={row}>
          <label className={label}>{$ui("Task Title")}<span className="text-rose-500">*</span>
          </label>
          <div className={control}>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={$ui("e.g. Prepare monthly HR report")}
              className={field}
            />
          </div>
        </div>
        <div className={`${row} items-start`}>
          <label className={`${label} pt-2`}>{$ui("Description")}</label>
          <div className={control}>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={$ui("Collect department attendance and leave summaries for monthly report.")}
              className={`${field} resize-none`}
            />
          </div>
        </div>
        <div className={row}>
          <label className={label}>{$ui("Task Type")}</label>
          <div className={control}>
            <select disabled value="Outside Work / Mission" className={field}>
              <option>{$ui("Outside Work / Mission")}</option>
            </select>
          </div>
        </div>
        <div className={row}>
          <label className={label}>{$ui("Priority")}</label>
          <div className={control}>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Task["priority"])} className={field}>
              <option value="low">{$ui("Low")}</option>
              <option value="medium">{$ui("Medium")}</option>
              <option value="high">{$ui("High")}</option>
              <option value="urgent">{$ui("Urgent")}</option>
            </select>
          </div>
        </div>
      </section>

      {/* SCHEDULE & LOCATION */}
      <section className="space-y-4 pt-6 border-t border-border">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("SCHEDULE & LOCATION")}</h2>
        <div className={row}>
          <label className={label}>{$ui("Start Date")}</label>
          <div className={control}>
            <DatePickerDMY value={startDate} onChange={setStartDate} placeholder={$ui("Select Start Date")} />
          </div>
        </div>
        <div className={row}>
          <label className={label}>{$ui("Due Date")}</label>
          <div className={control}>
            <DatePickerDMY value={dueDate} onChange={setDueDate} placeholder={$ui("Select Due Date")} />
          </div>
        </div>

        <TaskOutsideWorkSection
          isOutsideWork
          location={location}
          setLocation={setLocation}
        />
      </section>

      {/* SUBTASKS & ATTACHMENT */}
      <section className="space-y-4 pt-6 border-t border-border">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">{$ui("ATTACHMENT & SUBTASKS")}</h2>
        <div className={row}>
          <label className={label}>{$ui("Attachment")}</label>
          <div className={control}>
            <input
              ref={attachmentInputRef}
              type="file"
              onChange={(e) => setAttachment(e.target.files?.[0] || null)}
              className="hidden"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => attachmentInputRef.current?.click()}
                className="px-3 py-1.5 bg-muted hover:bg-slate-200 dark:bg-slate-800 text-foreground text-xs rounded border border-input cursor-pointer"
              >{$ui("Choose File")}</button>
              <span className="text-xs text-muted-foreground">
                {attachment ? attachment.name : $ui("No file chosen")}
              </span>
            </div>
          </div>
        </div>

        <div className={row}>
          <label className={label}>{$ui("Subtasks")}</label>
          <div className={control}>
            {showSubtask ? (
              <div className="flex items-center gap-2">
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder={$ui("Enter subtask name")}
                  className={field}
                />
                <button
                  type="button"
                  onClick={onAddSubtask}
                  className="px-3 py-2 bg-primary text-primary-foreground text-xs rounded cursor-pointer"
                >{$ui("Add")}</button>
                <button
                  type="button"
                  onClick={() => setShowSubtask(false)}
                  className="px-3 py-2 bg-slate-200 text-foreground text-xs rounded cursor-pointer"
                >{$ui("Cancel")}</button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubtask(true)}
                className="text-xs text-primary dark:text-sky-400 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-add-line" />{$ui("Add Subtask")}</button>
            )}
            {subtasks.length > 0 && (
              <ul className="mt-2 space-y-1">
                {subtasks.map((st) => (
                  <li key={st.id} className="text-xs text-foreground flex items-center justify-between p-1.5 bg-muted rounded">
                    <span>{st.title}</span>
                    <button
                      type="button"
                      onClick={() => setSubtasks((items) => items.filter((i) => i.id !== st.id))}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      <i className="ri-delete-bin-line" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </>
  );
};

