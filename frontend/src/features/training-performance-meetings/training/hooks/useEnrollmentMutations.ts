import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import type { Enrollment } from "../types";
import { recordTable } from "@/shared/api/recordTable";

interface UseEnrollmentMutationsProps {
  canManage: boolean;
  fetchData: () => Promise<void>;
}

export function useEnrollmentMutations({ canManage, fetchData }: UseEnrollmentMutationsProps) {
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [enrollCourseId, setEnrollCourseId] = useState<string | null>(null);
  const openEnroll = (courseId?: string) => {
    if (!canManage) {
      toast(appUiText("Permission Denied"), appUiText("Only administrators and managers can enroll employees."), "error");
      return;
    }
    // Click handlers pass an event, which is not a course.
    setEnrollCourseId(typeof courseId === "string" ? courseId : null);
    setShowEnrollModal(true);
  };

  const updateEnrollment = useCallback(
    async (id: string, updates: Partial<Enrollment>) => {
      if (!canManage) return;
      const { error } = await recordTable("training_enrollments").update(updates).eq("id", id);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to update enrollment"), "error");
        return;
      }
      toast(appUiText("Success"), appUiText("Enrollment updated"), "success");
      await fetchData();
    },
    [canManage, fetchData]
  );

  const deleteEnrollment = useCallback(
    async (enrollment: Enrollment) => {
      if (!canManage) return;
      if (!await confirmAction(appUiText("Remove this enrollment? It will be moved to the Recycle Bin."))) return;
      const { error } = await recordTable("training_enrollments")
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", enrollment.id);
      if (error) {
        toast(appUiText("Error"), appUiText("Failed to remove enrollment"), "error");
        return;
      }
      toast(appUiText("Success"), appUiText("Enrollment removed"), "success");
      await fetchData();
    },
    [canManage, fetchData]
  );

  return {
    showEnrollModal,
    setShowEnrollModal,
    enrollCourseId,
    openEnroll,
    updateEnrollment,
    deleteEnrollment,
  };
}
