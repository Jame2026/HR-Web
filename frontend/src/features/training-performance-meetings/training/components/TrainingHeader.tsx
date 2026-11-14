import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { TrainingTab, Course, Enrollment } from "../types";
import { TrainingExportMenu } from "./TrainingExportMenu";

interface TrainingHeaderProps {
  activeTab: TrainingTab;
  setActiveTab: (t: TrainingTab) => void;
  totalEnrolled: number;
  totalCompleted: number;
  totalCerts: number;
  avgProgress: number;
  canManage: boolean;
  onNewCourse: () => void;
  onOpenEnroll: () => void;
  courses?: Course[];
  enrollments?: Enrollment[];
  certificates?: Enrollment[];
  activeBranchName?: string;
}

export const TrainingHeader = memo(function TrainingHeader({
  activeTab,
  setActiveTab,
  totalEnrolled,
  totalCompleted,
  totalCerts,
  avgProgress,
  canManage,
  onNewCourse,
  onOpenEnroll,
  courses = [],
  enrollments = [],
  certificates = [],
  activeBranchName,
}: TrainingHeaderProps) {
  const $ui = useAppUiText();
  return (
    <div className="mb-6 space-y-5">
      {/* Top Title & CTA Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-foreground">{$ui("Training & Development")}</h1>
            {activeBranchName && (
              <span className="px-2.5 py-1 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-full text-xs font-bold flex items-center gap-1.5 shadow-2xs">
                <i className="ri-building-line text-sm" />
                {activeBranchName}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">{$ui("Manage courses, employee enrollments, and professional certifications")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* 3-Format Export Menu */}
          <TrainingExportMenu
            activeTab={activeTab}
            courses={courses}
            enrollments={enrollments}
            certificates={certificates}
          />

          {canManage && (
            <>
              <button
                onClick={() => onOpenEnroll()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-primary bg-white border border-border hover:bg-accent transition-colors shadow-2xs cursor-pointer"
              >
                <i className="ri-user-add-line" />{$ui("Enroll Staff")}</button>
              <button
                onClick={() => onNewCourse()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-primary-foreground bg-primary hover:bg-[#1F336A] transition-colors shadow-2xs cursor-pointer"
              >
                <i className="ri-add-line font-bold text-sm" />{$ui("New Course")}</button>
            </>
          )}
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Active Learners")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{totalEnrolled}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Completed Courses")}</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{totalCompleted}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Certificates Issued")}</p>
          <p className="text-2xl font-bold text-primary mt-1">{totalCerts}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-border shadow-2xs">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{$ui("Average Progress")}</p>
          <p className="text-2xl font-bold text-foreground mt-1">{avgProgress}%</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-border">
        {[
          { id: "courses" as const, label: "Course Catalog", icon: "ri-book-open-line" },
          { id: "calendar" as const, label: "Schedule & Deadlines", icon: "ri-calendar-event-line" },
          { id: "enrollments" as const, label: "Learner Enrollments", icon: "ri-group-line" },
          { id: "certificates" as const, label: "Certifications", icon: "ri-award-line" },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all cursor-pointer ${
              activeTab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground hover:border-input"
            }`}
          >
            <i className={t.icon} />
            {$ui(t.label)}
          </button>
        ))}
      </div>
    </div>
  );
});
