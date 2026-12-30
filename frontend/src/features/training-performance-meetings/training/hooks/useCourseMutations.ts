import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Course } from "../types";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface UseCourseMutationsProps {
  actorName: string;
  canManage: boolean;
  effectiveBranchId: string | null;
  userBranchId: string | null;
  fetchData: () => Promise<void>;
}

export function useCourseMutations({
  actorName,
  canManage,
  effectiveBranchId,
  userBranchId,
  fetchData,
}: UseCourseMutationsProps) {
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  /** Date the New course form starts on; empty lets the form choose the next working day. */
  const [newCourseDate, setNewCourseDate] = useState("");

  const targetBranch = effectiveBranchId || userBranchId || "";

  const openNewCourse = (initialDate?: string) => {
    if (!canManage) {
      toast(appUiText("Permission Denied"), appUiText("Only administrators and managers can create training courses."), "error");
      return;
    }
    setEditingCourseId(null);
    // Click handlers pass an event, which is not a date.
    setNewCourseDate(typeof initialDate === "string" ? initialDate : "");
    setShowCourseModal(true);
  };

  const openEditCourse = (course: Course) => {
    if (!canManage) return;
    setEditingCourseId(course.id);
    setSelectedCourse(null);
    setShowCourseModal(true);
  };

  const deleteCourse = useCallback(
    async (course: Course) => {
      if (!canManage) return false;
      if (!await confirmAction(appUiText("Delete \"{{value0}}\"? It will be moved to the Recycle Bin and can be restored later.", { value0: (course.title) }))) return false;

      const { error } = await recordTable("training_courses")
        .update({ deleted_at: new Date().toISOString(), deleted_by: actorName })
        .eq("id", course.id);

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to delete course"), "error");
        return false;
      }

      // Also release the course's room booking (soft delete, audited, on the server)
      const { error: releaseErr } = await asResult(api.delete(`/meetings-training/training/courses/${course.id}/room-booking`));
      if (releaseErr) console.warn("Could not release the room booking for the deleted course:", releaseErr);

      toast(appUiText("Success"), appUiText("Course moved to recycle bin"), "success");
      logActivity({
        module: "training",
        action: "deleted",
        entityType: "training_course",
        entityId: course.id,
        actorName,
        actorRole: "Admin",
        description: `Moved training course "${course.title}" to Recycle Bin`,
        branchId: course.branch_id || targetBranch,
      });
      setSelectedCourse(null);
      await fetchData();
      return true;
    },
    [canManage, actorName, targetBranch, fetchData]
  );

  return {
    selectedCourse,
    setSelectedCourse,
    showCourseModal,
    setShowCourseModal,
    editingCourseId,
    newCourseDate,
    openNewCourse,
    openEditCourse,
    deleteCourse,
  };
}
