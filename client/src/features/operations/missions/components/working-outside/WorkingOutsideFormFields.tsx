import React from "react";
import { DatePickerDMY } from "@/components/common/DatePickerDMY";
import { TaskOutsideWorkSection } from "@/features/operations/tasks/components/modals/TaskOutsideWorkSection";
import type { LocationData } from "@/features/operations/tasks/components/modals/TaskOutsideWorkMissionForm";
import type { SubtaskItem, Task } from "@/features/operations/tasks/types";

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
  "w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-xl text-xs font-medium focus:bg-white focus:outline-none focus:border-[#253C7D]";
const row = "grid grid-cols-1 sm:grid-cols-12 gap-3 items-center";
const label = "sm:col-span-2 sm:text-right font-medium text-slate-700 dark:text-slate-300 text-xs";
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
  return (
    <>
      {/* TASK INFO */}
      <section className="space-y-4">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">TASK INFO</h2>
        <div className={row}>
          <label className={label}>
            Task Title <span className="text-rose-500">*</span>
          </label>
          <div className={control}>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Prepare monthly HR report"
              className={field}
            />
          </div>
        </div>
        <div className={`${row} items-start`}>
          <label className={`${label} pt-2`}>Description</label>
          <div className={control}>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Collect department attendance and leave summaries for monthly report."
              className={`${field} resize-none`}
            />
          </div>
        </div>
        <div className={row}>
          <label className={label}>Task Type</label>
          <div className={control}>
            <select disabled value="Outside Work / Mission" className={field}>
              <option>Outside Work / Mission</option>
            </select>
          </div>
        </div>
        <div className={row}>
          <label className={label}>Priority</label>
          <div className={control}>
            <select value={priority} onChange={(e) => setPriority(e.target.value as Task["priority"])} className={field}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
        </div>
      </section>

      {/* SCHEDULE & LOCATION */}
      <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">SCHEDULE &amp; LOCATION</h2>
        <div className={row}>
          <label className={label}>Start Date</label>
          <div className={control}>
            <DatePickerDMY value={startDate} onChange={setStartDate} placeholder="Select Start Date" />
          </div>
        </div>
        <div className={row}>
          <label className={label}>Due Date</label>
          <div className={control}>
            <DatePickerDMY value={dueDate} onChange={setDueDate} placeholder="Select Due Date" />
          </div>
        </div>

        <TaskOutsideWorkSection
          taskType="Outside Work / Mission"
          location={location}
          onLocationChange={setLocation}
          subtasks={subtasks}
          onSubtasksChange={setSubtasks}
          attachment={attachment}
          onAttachmentChange={setAttachment}
        />
      </section>

      {/* SUBTASKS & ATTACHMENT */}
      <section className="space-y-4 pt-6 border-t border-slate-100 dark:border-slate-800">
        <h2 className="text-xs font-bold text-[#0284c7] uppercase tracking-wider">ATTACHMENT &amp; SUBTASKS</h2>
        <div className={row}>
          <label className={label}>Attachment</label>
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
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
              >
                Choose File
              </button>
              <span className="text-xs text-slate-500">
                {attachment ? attachment.name : "No file chosen"}
              </span>
            </div>
          </div>
        </div>

        <div className={row}>
          <label className={label}>Subtasks</label>
          <div className={control}>
            {showSubtask ? (
              <div className="flex items-center gap-2">
                <input
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Enter subtask name"
                  className={field}
                />
                <button
                  type="button"
                  onClick={onAddSubtask}
                  className="px-3 py-2 bg-[#253C7D] text-white text-xs rounded cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setShowSubtask(false)}
                  className="px-3 py-2 bg-slate-200 text-slate-700 text-xs rounded cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowSubtask(true)}
                className="text-xs text-[#253C7D] dark:text-sky-400 font-medium inline-flex items-center gap-1 cursor-pointer"
              >
                <i className="ri-add-line" /> Add Subtask
              </button>
            )}
            {subtasks.length > 0 && (
              <ul className="mt-2 space-y-1">
                {subtasks.map((st) => (
                  <li key={st.id} className="text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between p-1.5 bg-slate-50 dark:bg-slate-800 rounded">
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

