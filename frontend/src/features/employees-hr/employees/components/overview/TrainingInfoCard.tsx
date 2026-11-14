import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React, { useEffect, useState } from "react";
import { api } from "@/shared/lib/apiClient";
import type { Employee } from "../../types";
import { formatDMY } from "../../dateUtils";

interface EnrollmentItem {
  id: string;
  status: string;
  enrolled_at: string;
  completed_at?: string;
  training_courses?: {
    id: string;
    title: string;
    category?: string;
    instructor?: string;
    duration_hours?: number;
  } | null;
}

interface TrainingInfoCardProps {
  employee: Employee;
  onCountLoaded?: (count: number) => void;
}

export const TrainingInfoCard: React.FC<TrainingInfoCardProps> = ({ employee, onCountLoaded }) => {
  const $ui = useAppUiText();
  const [enrollments, setEnrollments] = useState<EnrollmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const onCountLoadedRef = React.useRef(onCountLoaded);

  useEffect(() => {
    onCountLoadedRef.current = onCountLoaded;
  }, [onCountLoaded]);

  useEffect(() => {
    if (!employee?.id) return;
    let isCancelled = false;

    const fetchEnrollments = async () => {
      setLoading(true);
      try {
        const data = await api.get<EnrollmentItem[]>(
          `/hr/training/enrollments?employee_id=${encodeURIComponent(employee.id)}&include=training_courses`
        );

        if (isCancelled) return;

        if (data) {
          setEnrollments(data);
          onCountLoadedRef.current?.(data.length);
        } else {
          setEnrollments([]);
          onCountLoadedRef.current?.(0);
        }
      } catch (err) {
        console.warn("Could not load training history:", err);
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchEnrollments();

    return () => {
      isCancelled = true;
    };
  }, [employee.id]);

  const trainingHistory: any[] = (employee?.training_history as any[]) || [];
  const educationHistory: any[] = (employee?.education_history as any[]) || [];

  const totalTrainingCount = enrollments.length + trainingHistory.length;

  useEffect(() => {
    onCountLoadedRef.current?.(totalTrainingCount);
  }, [totalTrainingCount]);

  const getStatusBadge = (status: string) => {
    switch (status?.toLowerCase()) {
      case "completed":
        return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "in_progress":
        return "bg-sky-50 text-sky-700 border-sky-200";
      default:
        return "bg-indigo-50 text-indigo-700 border-indigo-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Professional Training & Workshops */}
      <div className="bg-white border border-border rounded-2xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600 shadow-2xs">
              <i className="ri-graduation-cap-line text-xl" />
            </div>
            <div>
              <h3 className="text-sm font-black text-foreground uppercase tracking-wide">{$ui("Training & Skills Development")}</h3>
              <p className="text-xs text-muted-foreground font-medium">{$ui("Seminars, completed workshops, and developmental programs on record")}</p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 bg-sky-50 border border-sky-200 rounded-full text-sky-800">{$ui("Records:")}{totalTrainingCount}
          </span>
        </div>

        {/* Hiring Setup Training History */}
        {trainingHistory.length > 0 && (
          <div className="space-y-2">
            <span className="text-[11px] font-black uppercase text-muted-foreground tracking-wider block">{$ui("Workshops & Certified Trainings")}</span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {trainingHistory.map((tr, idx) => (
                <div
                  key={idx}
                  className="p-4 border border-border rounded-xl bg-muted hover:bg-accent transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">{tr.subject || $ui("Training Program")}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">{$ui("Completed")}</span>
                  </div>
                  <p className="text-xs text-foreground font-medium mt-1 flex items-center gap-1.5">
                    <i className="ri-building-line text-primary" />
                    <span>{tr.institue || $ui("Training Provider")}</span>
                  </p>
                  <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                    <span>
                      {tr.start_date || "—"} {tr.end_date ? $ui("to {{value0}}", { value0: (tr.end_date) }) : ""}
                    </span>
                    {tr.remark && <span className="font-sans italic">{tr.remark}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Corporate Course Enrollments */}
        {enrollments.length > 0 && (
          <div className="space-y-2 pt-3 border-t border-border">
            <span className="text-[11px] font-black uppercase text-muted-foreground tracking-wider block">{$ui("Active LMS Course Enrollments")}</span>
            <div className="divide-y divide-border space-y-3">
              {enrollments.map((en) => {
                const course = en.training_courses;
                return (
                  <div key={en.id} className="pt-3 first:pt-0 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">
                          {course?.title || $ui("Corporate Upskilling Course")}
                        </span>
                        {course?.category && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-muted text-foreground rounded font-medium">
                            {course.category}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground mt-0.5">{$ui("Instructor:")}{course?.instructor || $ui("Internal HR")}{" "}{$ui("&middot;")}{" "}
                        {course?.duration_hours ? $ui("{{value0}} hrs", { value0: (course.duration_hours) }) : $ui("Self-paced")}
                      </div>
                    </div>
                    <div className="text-right">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full border font-bold uppercase ${getStatusBadge(
                          en.status
                        )}`}
                      >
                        {en.status || $ui("Enrolled")}
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground block mt-1">
                        {formatDMY(en.enrolled_at)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {totalTrainingCount === 0 && !loading && (
          <div className="py-8 text-center bg-muted border border-dashed border-border rounded-xl">
            <i className="ri-book-open-line text-3xl text-muted-foreground block mb-1" />
            <span className="text-xs font-bold text-foreground">{$ui("No Training Records")}</span>
            <p className="text-[11px] text-muted-foreground mt-0.5">{$ui("No training programs or workshop attendances on file for this staff member.")}</p>
          </div>
        )}
      </div>

      {/* 2. Educational Background */}
      {educationHistory.length > 0 && (
        <div className="bg-white border border-border rounded-2xl p-6 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-xs font-black text-foreground uppercase tracking-wider flex items-center gap-2">
              <i className="ri-book-3-line text-primary" />
              <span>{$ui("Educational Degrees & Academic Qualifications")}</span>
            </h4>
            <span className="text-[11px] font-bold text-muted-foreground">
              {educationHistory.length}{" "}{$ui("academic credential")}{educationHistory.length > 1 ? "s" : ""}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {educationHistory.map((edu, idx) => (
              <div
                key={idx}
                className="p-3.5 border border-border rounded-xl bg-muted flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      {edu.degree || $ui("Degree / Diploma")}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-primary border border-blue-200">
                      {edu.subject || $ui("General")}
                    </span>
                  </div>
                  <p className="text-xs text-foreground font-medium mt-1">
                    {edu.institue || $ui("School / University")}
                  </p>
                </div>
                <div className="mt-2.5 pt-2 border-t border-border flex items-center justify-between text-[10px] text-muted-foreground font-mono">
                  <span>
                    {edu.start_date || "—"}{" "}{$ui("to")}{" "}{edu.end_date || "—"}
                  </span>
                  {edu.remark && <span className="italic font-sans text-muted-foreground">{edu.remark}</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
