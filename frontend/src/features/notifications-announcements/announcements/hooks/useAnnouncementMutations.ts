import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { useBranchScope } from "@/context/BranchContext";
import { toast } from "@/components/Toast";
import { logActivity } from "@/lib/audit";
import type { Announcement, AnnouncementFormState } from "../types";
import {
  normalizeAnnouncementPayload,
  saveAnnouncementRecord,
  deleteAnnouncementRecord,
  acknowledgeUrgentAnnouncementRecord,
} from "./announcementMutationHelpers";

interface UseAnnouncementMutationsProps {
  canManage: boolean;
  mustAcceptUrgentAnnouncements: boolean;
  setAnnouncements: React.Dispatch<React.SetStateAction<Announcement[]>>;
  setAcceptedUrgentIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  setSelectedId: React.Dispatch<React.SetStateAction<string | null>>;
  loadAnnouncements: () => Promise<void>;
}

export function useAnnouncementMutations({
  canManage,
  mustAcceptUrgentAnnouncements,
  setAnnouncements,
  setAcceptedUrgentIds,
  setSelectedId,
  loadAnnouncements,
}: UseAnnouncementMutationsProps) {
  const { user } = useAuth();
  const { role } = usePermissions();
  const { isSuperAdmin, targetBranch } = useBranchScope();
  const authorName = (user?.user_metadata?.display_name as string) || user?.email || "Unknown";

  const [submitting, setSubmitting] = useState(false);
  const [acceptingUrgent, setAcceptingUrgent] = useState(false);
  const [acceptUrgentError, setAcceptUrgentError] = useState("");

  const openAnnouncement = useCallback(
    async (a: Announcement) => {
      setSelectedId(a.id);
      try {
        const updated = await api.post<{ view_count: number }>(`/announcements/${encodeURIComponent(a.id)}/view`);
        setAnnouncements((prev) => prev.map((item) => item.id === a.id ? { ...item, view_count: updated.view_count } : item));
      } catch (error) {
        console.error('Failed to record announcement view:', error);
      }
    },
    [setAnnouncements, setSelectedId]
  );

  const acceptUrgentAnnouncement = useCallback(
    async (announcementId: string, title?: string) => {
      if (!user?.id || !mustAcceptUrgentAnnouncements || acceptingUrgent) return;
      setAcceptingUrgent(true);
      setAcceptUrgentError("");

      try {
        const acknowledgedId = await acknowledgeUrgentAnnouncementRecord({
          announcementId,
          userId: user.id,
          title,
          authorName,
          authorRole: role?.name,
        });

        setAcceptedUrgentIds((prev) => new Set(prev).add(acknowledgedId));
        toast(appUiText("Acknowledged"), appUiText("You have acknowledged this urgent announcement."), "success");
      } catch (error) {
        setAcceptUrgentError("Could not accept yet. Please refresh and try again.");
        toast(appUiText("Error"), appUiText("Could not acknowledge urgent announcement."), "error");
      } finally {
        setAcceptingUrgent(false);
      }
    },
    [user?.id, mustAcceptUrgentAnnouncements, acceptingUrgent, authorName, role?.name, setAcceptedUrgentIds]
  );

  const handleTogglePin = useCallback(
    async (a: Announcement, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!canManage) return;

      const newPinned = !a.pinned;
      try {
        await api.post(`/announcements/${encodeURIComponent(a.id)}/pin`, { pinned: newPinned });
        setAnnouncements((prev) =>
          prev.map((item) => (item.id === a.id ? { ...item, pinned: newPinned } : item))
        );
        toast(appUiText("Pin Updated"), appUiText("Announcement \"{{value0}}\" is {{value1}}.", { value0: (a.title), value1: (newPinned ? "pinned to top" : "unpinned") }), "success");
        logActivity({
          module: "announcements",
          action: "updated",
          entityType: "announcement",
          entityId: a.id,
          actorName: authorName,
          actorRole: role?.name || "Unknown",
          description: `${newPinned ? "Pinned" : "Unpinned"} announcement "${a.title}"`,
        });
      } catch (error) { toast(appUiText("Error"), appUiText("Could not update announcement pin"), "error"); }
    },
    [canManage, authorName, role?.name, setAnnouncements]
  );

  const handleSaveAnnouncement = useCallback(
    async (form: AnnouncementFormState, editingId: string | null) => {
      if (!canManage) {
        toast(appUiText("Permission Required"), appUiText("You do not have permission to manage announcements."), "error");
        return false;
      }
      if (!form.title.trim()) {
        toast(appUiText("Title Required"), appUiText("Please enter an announcement headline."), "warning");
        return false;
      }
      if (submitting) return false;
      setSubmitting(true);

      try {
        const payload = normalizeAnnouncementPayload(form, isSuperAdmin, targetBranch, authorName, role?.name);

        const savedId = await saveAnnouncementRecord({
          payload,
          editingId,
          userId: user?.id,
          authorName,
          authorRole: role?.name,
        });

        if (payload.priority === "urgent" && savedId) {
          setAcceptedUrgentIds((prev) => new Set(prev).add(savedId));
        }

        toast(
          editingId ? appUiText("Announcement Updated") : appUiText("Broadcast Posted"),
          editingId
            ? appUiText("Announcement changes saved successfully.")
            : appUiText("New company announcement published successfully."),
          "success"
        );

        await loadAnnouncements();
        return true;
      } catch (err: any) {
        console.error("Save announcement error:", err);
        toast(appUiText("Save Failed"), err?.message || appUiText("An unexpected error occurred while saving."), "error");
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [canManage, submitting, isSuperAdmin, targetBranch, authorName, role?.name, user?.id, setAcceptedUrgentIds, loadAnnouncements]
  );

  const deleteAnnouncement = useCallback(
    async (a: Announcement, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (!canManage) return;
      if (!await confirmAction(appUiText("Move announcement \"{{value0}}\" to the Recycle Bin? It can be restored later.", { value0: (a.title) }))) return;

      try {
        await deleteAnnouncementRecord({
          announcement: a,
          authorName,
          authorRole: role?.name,
        });

        setSelectedId((prev) => (prev === a.id ? null : prev));
        toast(appUiText("Moved to Recycle Bin"), appUiText("\"{{value0}}\" moved to Recycle Bin.", { value0: (a.title) }), "success");
        await loadAnnouncements();
      } catch (error) {
        toast(appUiText("Error"), appUiText("Failed to delete announcement"), "error");
      }
    },
    [canManage, authorName, role?.name, setSelectedId, loadAnnouncements]
  );

  return {
    submitting,
    acceptingUrgent,
    acceptUrgentError,
    authorName,
    openAnnouncement,
    acceptUrgentAnnouncement,
    handleTogglePin,
    handleSaveAnnouncement,
    deleteAnnouncement,
  };
}
