import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { CourseScheduleCard } from "./CourseScheduleCard";
import { memo, useMemo } from "react";
import type { Course, Enrollment } from "../../types";
import { FORMAT_CONFIG, ENROLL_STATUS_CONFIG } from "../../constants";
import { initials } from "../../trainingUtils";

interface CourseDetailDrawerProps {
  course: Course | null;
  enrollments: Enrollment[];
  canManage: boolean;
  onClose: () => void;
  onEdit: (c: Course) => void;
  onDelete: (c: Course) => void;
  onEnroll: (courseId: string, defaultDueDate?: string) => void;
}

export const CourseDetailDrawer = memo(function CourseDetailDrawer({
  course,
  enrollments,
  canManage,
  onClose,
  onEdit,
  onDelete,
  onEnroll,
}: CourseDetailDrawerProps) {
  const $ui = useAppUiText();
  const format = course ? FORMAT_CONFIG[course.format] || FORMAT_CONFIG.online : FORMAT_CONFIG.online;

  // Deduplicate enrollments by employee_id so the same employee is never shown twice
  const courseEnrollments = useMemo(() => {
    if (!course) return [];
    const list = enrollments.filter((e) => e.course_id === course.id);
    const map = new Map<string, Enrollment>();
    list.forEach((e) => {
      if (!map.has(e.employee_id)) {
        map.set(e.employee_id, e);
      } else {
        const existing = map.get(e.employee_id)!;
        if ((e.progress || 0) >= (existing.progress || 0)) {
          map.set(e.employee_id, e);
        }
      }
    });
    return Array.from(map.values());
  }, [enrollments, course]);

  if (!course) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-border flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${format.color}`}
              >
                <i className={format.icon} />
                {$ui(format.label)}
              </span>
              {course.is_admin_course ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100/70 text-primary flex items-center gap-1">
                  <i className="ri-global-line" />{$ui("Global")}</span>
              ) : course.branches?.name ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-50 text-indigo-700 flex items-center gap-1">
                  <i className="ri-building-line" /> {course.branches.name}
                </span>
              ) : null}
            </div>
            <h2 className="text-base font-bold text-foreground leading-snug">{course.title}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">{course.category}</p>
          </div>

          <div className="flex items-center gap-1">
            {canManage && (
              <>
                <button
                  onClick={() => onEdit(course)}
                  className="p-1.5 text-muted-foreground hover:text-primary hover:bg-accent rounded-lg cursor-pointer"
                  title={$ui("Edit Course")}
                >
                  <i className="ri-pencil-line text-base" />
                </button>
                <button
                  onClick={() => onDelete(course)}
                  className="p-1.5 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  title={$ui("Delete Course")}
                >
                  <i className="ri-delete-bin-line text-base" />
                </button>
              </>
            )}
            <button
              onClick={onClose}
              className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg cursor-pointer"
            >
              <i className="ri-close-line text-lg" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <CourseScheduleCard course={course} />

          {/* Overview */}
          {course.description && (
            <div>
              <h4 className="font-bold text-foreground mb-1">{$ui("Course Syllabus & Overview")}</h4>
              <p className="text-foreground leading-relaxed bg-muted p-3 rounded-xl border border-border whitespace-pre-wrap">
                {course.description}
              </p>
            </div>
          )}

          {/* Metadata Cards */}
          <div className="grid grid-cols-2 gap-3 p-3.5 bg-muted rounded-xl border border-border">
            <div>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{$ui("Duration")}</span>
              <p className="font-bold text-foreground mt-0.5">
                {course.duration_hours ? $ui("{{value0}} hours", { value0: (course.duration_hours) }) : $ui("Self-Paced")}
              </p>
            </div>
            <div>
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider">{$ui("Instructor / Host")}</span>
              <p className="font-bold text-foreground mt-0.5 truncate">
                {course.instructor || course.created_by_name || $ui("Internal HR")}
              </p>
            </div>
          </div>

          {/* Enrolled Staff List */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-bold text-foreground">{$ui("Enrolled Learners (")}{courseEnrollments.length})
              </h4>
              {canManage && (
                <button
                  type="button"
                  onClick={() => onEnroll(course.id, course.scheduled_date || undefined)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary text-primary-foreground hover:bg-[#1E293B] font-bold text-xs transition-all shadow-xs hover:shadow cursor-pointer"
                >
                  <i className="ri-user-add-line text-sm" />
                  <span>{$ui("+ Enroll Staff")}</span>
                </button>
              )}
            </div>

            {courseEnrollments.length === 0 ? (
              <p className="text-muted-foreground italic">{$ui("No employees enrolled in this course yet.")}</p>
            ) : (
              <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                {courseEnrollments.map((enr) => {
                  const emp = enr.employees;
                  const empName = emp ? `${emp.last_name} ${emp.first_name}` : "Unknown";
                  const st = ENROLL_STATUS_CONFIG[enr.status] || ENROLL_STATUS_CONFIG.enrolled;

                  return (
                    <div
                      key={enr.id}
                      className="p-2.5 flex items-center justify-between gap-2 hover:bg-accent transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {emp?.avatar_url ? (
                          <img
                            src={emp.avatar_url}
                            alt={empName}
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-primary text-primary-foreground text-[8px] font-bold flex items-center justify-center shrink-0">
                            {initials(emp?.first_name, emp?.last_name)}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">{empName}</p>
                          <p className="text-[10px] text-muted-foreground">
                            {emp?.department || $ui("General")}{" "}{$ui("&middot;")}{" "}{enr.progress}%
                          </p>
                        </div>
                      </div>

                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[9px] font-bold shrink-0 ${st.color}`}
                      >
                        {$ui(st.label)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
