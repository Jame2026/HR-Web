import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { memo } from "react";
import type { Course, Enrollment } from "../../types";
import { CourseCard } from "./CourseCard";

interface CoursesGridViewProps {
  courses: Course[];
  enrollments: Enrollment[];
  canManage: boolean;
  onSelect: (c: Course) => void;
  onEdit: (c: Course) => void;
  onDelete: (c: Course) => void;
  onEnroll: (courseId: string, defaultDueDate?: string) => void;
}

export const CoursesGridView = memo(function CoursesGridView({
  courses,
  enrollments,
  canManage,
  onSelect,
  onEdit,
  onDelete,
  onEnroll,
}: CoursesGridViewProps) {
  const $ui = useAppUiText();
  if (courses.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-border p-12 text-center shadow-2xs">
        <i className="ri-book-open-line text-4xl text-gray-300 mb-2" />
        <p className="text-sm font-semibold text-foreground">{$ui("No courses match your filter")}</p>
        <p className="text-xs text-muted-foreground mt-1">{$ui("Try clearing your search query or selecting a different category.")}</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      {courses.map((course) => (
        <CourseCard
          key={course.id}
          course={course}
          enrollments={enrollments}
          canManage={canManage}
          onSelect={onSelect}
          onEdit={onEdit}
          onDelete={onDelete}
          onEnroll={onEnroll}
        />
      ))}
    </div>
  );
});
