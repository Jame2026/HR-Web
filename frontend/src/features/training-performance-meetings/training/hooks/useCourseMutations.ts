import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { syncCourseEnrollments, syncCourseRoom } from "./courseSync";
import { useState, useCallback } from "react";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Course, CourseFormState, Enrollment } from "../types";
import { emptyCourseForm } from "../constants";
import { encodeCourseDescription } from "../components/modals/courseModalUtils";
import { recordTable } from "@/shared/api/recordTable";
import { asResult } from "@/shared/api/recordLookups";
import { api } from "@/shared/lib/apiClient";

interface UseCourseMutationsProps {
  actorName: string;
  canManage: boolean;
  isSuperAdmin: boolean;
  effectiveBranchId: string | null;
  userBranchId: string | null;
  enrollments?: Enrollment[];
  fetchData: () => Promise<void>;
  setSaving: (v: boolean) => void;
}

export function useCourseMutations({
  actorName,
  canManage,
  isSuperAdmin,
  effectiveBranchId,
  userBranchId,
  enrollments = [],
  fetchData,
  setSaving,
}: UseCourseMutationsProps) {
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [showCourseModal, setShowCourseModal] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null);
  const [newCourse, setNewCourse] = useState<CourseFormState>(emptyCourseForm);

  const targetBranch = effectiveBranchId || userBranchId || "";

  const openNewCourse = (initialDate?: string) => {
    if (!canManage) {
      toast(appUiText("Permission Denied"), appUiText("Only administrators and managers can create training courses."), "error");
      return;
    }
    const safeDate = typeof initialDate === "string" ? initialDate : new Date().toISOString().slice(0, 10);
    setEditingCourseId(null);
    setNewCourse({
      ...emptyCourseForm,
      is_admin_course: isSuperAdmin && !effectiveBranchId,
      branch_id: targetBranch,
      scheduled_date: safeDate,
      start_time: "09:00",
      end_time: "11:00",
      duration_hours: "2",
      special_requirements: [],
      custom_requirement: "",
      refreshments: [],
      custom_refreshment: "",
    });
    setShowCourseModal(true);
  };

  const openEditCourse = async (course: Course) => {
    if (!canManage) return;

    // Load currently enrolled employees for this course
    const existingEnrolledIds = enrollments
      .filter((e) => e.course_id === course.id && e.status !== "dropped")
      .map((e) => e.employee_id);

    setNewCourse({
      title: course.title,
      description: course.description || "",
      category: course.category,
      duration_hours: course.duration_hours != null ? String(course.duration_hours) : "",
      instructor: course.instructor || "",
      format: course.format,
      status: course.status,
      branch_id: course.branch_id || targetBranch,
      is_admin_course: !course.branch_id,
      scheduled_date: course.scheduled_date || "",
      start_time: course.start_time || "09:00",
      end_time: course.end_time || "11:00",
      location: course.location || "",
      invited_employee_ids: existingEnrolledIds,
      special_requirements: course.special_requirements || [],
      custom_requirement: course.custom_requirement || "",
      refreshments: course.refreshments || [],
      custom_refreshment: course.custom_refreshment || "",
    });
    setEditingCourseId(course.id);
    setSelectedCourse(null);
    setShowCourseModal(true);

    // Also fetch fresh from database to ensure complete sync
    try {
      const { data: dbEnrs } = await recordTable("training_enrollments")
        .select("employee_id")
        .eq("course_id", course.id)
        .neq("status", "dropped")
        .is("deleted_at", null);

      if (dbEnrs && dbEnrs.length > 0) {
        const dbIds = Array.from(new Set<string>(dbEnrs.map((x: { employee_id: string }) => x.employee_id)));
        setNewCourse((prev) => ({
          ...prev,
          invited_employee_ids: dbIds,
        }));
      }
    } catch (e) {
      console.warn("Could not query fresh enrolled staff:", e);
    }
  };

  const saveCourse = useCallback(async () => {
    if (!newCourse.title.trim() || !canManage) return;
    setSaving(true);

    const resolvedBranchId = newCourse.is_admin_course ? null : (newCourse.branch_id || targetBranch || null);

    const encodedDescription = encodeCourseDescription(newCourse.description, {
      scheduled_date: newCourse.scheduled_date,
      start_time: newCourse.start_time,
      end_time: newCourse.end_time,
      location: newCourse.location,
      created_by_name: actorName,
      special_requirements: newCourse.special_requirements,
      custom_requirement: newCourse.custom_requirement,
      refreshments: newCourse.refreshments,
      custom_refreshment: newCourse.custom_refreshment,
    });

    const payload: Record<string, any> = {
      title: newCourse.title.trim(),
      description: encodedDescription || null,
      category: newCourse.category,
      duration_hours: newCourse.duration_hours ? parseFloat(newCourse.duration_hours) : null,
      instructor: newCourse.instructor || null,
      format: newCourse.format,
      status: newCourse.status,
      branch_id: resolvedBranchId,
      scheduled_date: newCourse.scheduled_date || null,
      start_time: newCourse.start_time || null,
      end_time: newCourse.end_time || null,
      location: newCourse.location || null,
    };

    if (!editingCourseId) {
      payload.created_by_name = actorName;
    }

    let resData: any = null;
    const { data, error } = editingCourseId
      ? await recordTable("training_courses").update(payload).eq("id", editingCourseId).select().single()
      : await recordTable("training_courses").insert(payload).select().single();

    if (error) {
      // Retry without new schedule columns if database column migration is pending
      console.warn("Retrying course save without schedule columns:", error);
      delete payload.scheduled_date;
      delete payload.start_time;
      delete payload.end_time;
      delete payload.location;

      const { data: retryData, error: retryErr } = editingCourseId
        ? await recordTable("training_courses").update(payload).eq("id", editingCourseId).select().single()
        : await recordTable("training_courses").insert(payload).select().single();

      if (retryErr) {
        setSaving(false);
        toast(appUiText("Error"), appUiText("Failed to save course"), "error");
        return;
      }
      resData = retryData;
    } else {
      resData = data;
    }

    const savedCourseId = resData?.id || editingCourseId;

    await syncCourseEnrollments(newCourse, savedCourseId, resolvedBranchId);
    await syncCourseRoom(newCourse, savedCourseId, resolvedBranchId, actorName);

    setSaving(false);
    toast(appUiText("Success"), editingCourseId ? appUiText("Course updated") : appUiText("Training session scheduled successfully"), "success");
    logActivity({
      module: "training",
      action: editingCourseId ? "updated" : "created",
      entityType: "training_course",
      entityId: savedCourseId,
      actorName,
      actorRole: "Admin",
      description: `${editingCourseId ? "Updated" : "Scheduled"} training course "${newCourse.title.trim()}"${
        newCourse.scheduled_date ? ` for ${newCourse.scheduled_date}` : ""
      }`,
      branchId: resolvedBranchId,
    });
    setShowCourseModal(false);
    setEditingCourseId(null);
    setNewCourse(emptyCourseForm);
    await fetchData();
  }, [newCourse, canManage, targetBranch, editingCourseId, actorName, fetchData, setSaving]);

  const deleteCourse = useCallback(
    async (course: Course) => {
      if (!canManage) return;
      if (!await confirmAction(appUiText("Delete \"{{value0}}\"? It will be moved to the Recycle Bin and can be restored later.", { value0: (course.title) }))) return;

      const { error } = await recordTable("training_courses")
        .update({ deleted_at: new Date().toISOString(), deleted_by: actorName })
        .eq("id", course.id);

      if (error) {
        toast(appUiText("Error"), appUiText("Failed to delete course"), "error");
        return;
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
    },
    [canManage, actorName, targetBranch, fetchData]
  );

  return {
    selectedCourse,
    setSelectedCourse,
    showCourseModal,
    setShowCourseModal,
    editingCourseId,
    newCourse,
    setNewCourse,
    openNewCourse,
    openEditCourse,
    saveCourse,
    deleteCourse,
  };
}
