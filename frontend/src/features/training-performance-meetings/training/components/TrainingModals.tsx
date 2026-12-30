import { useNavigate } from "react-router-dom";
import { toast } from "@/components/Toast";
import { uiText as appUiText } from "@/i18n/ui-text";
import type { useTraining } from "../hooks/useTraining";
import { CourseFormModal } from "./form/CourseFormModal";
import { EnrollStaffModal } from "./enroll/EnrollStaffModal";
import { CourseDetailDrawer } from "./modals/CourseDetailDrawer";

export function TrainingModals({ training: t }: { training: ReturnType<typeof useTraining> }) {
  const navigate = useNavigate();
  const closeCourseForm = (saved: { id: string; created: boolean } | null) => {
    t.setShowCourseModal(false);
    if (!saved) return;
    void t.fetchData();
    if (!saved.created) return;
    toast(appUiText("Success"), appUiText("Course created. Next, enroll the staff who should join."), "success");
    navigate(`/training/${saved.id}`);
  };

  return (
    <>
      {t.showCourseModal && (
        <CourseFormModal
          courseId={t.editingCourseId}
          initialDate={t.editingCourseId ? undefined : t.newCourseDate || undefined}
          defaultBranch={t.effectiveBranchId || t.userBranchId || ""}
          branches={t.branches}
          canCompanyWide={t.isSuperAdmin}
          onClose={closeCourseForm}
        />
      )}
      {t.showEnrollModal && (
        <EnrollStaffModal
          initialCourseId={t.enrollCourseId}
          fetchData={t.fetchData}
          onClose={() => t.setShowEnrollModal(false)}
        />
      )}
      <CourseDetailDrawer
        course={t.selectedCourse}
        enrollments={t.enrollments}
        canManage={t.canManage}
        onClose={() => t.setSelectedCourse(null)}
        onEdit={t.openEditCourse}
        onDelete={t.deleteCourse}
        onEnroll={t.openEnroll}
      />
    </>
  );
}
