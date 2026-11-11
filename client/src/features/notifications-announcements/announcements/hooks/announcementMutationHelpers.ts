import { api } from "@/shared/lib/apiClient";
import { logActivity } from "@/lib/audit";
import type { Announcement, AnnouncementFormState } from "../types";
import { alertEmployeesAboutAnnouncement } from "./announcementNotificationHelpers";

export function normalizeAnnouncementPayload(
  form: AnnouncementFormState,
  isSuperAdmin: boolean,
  targetBranch: string | null | undefined,
  authorName: string,
  authorRole?: string | null
) {
  const VALID_CATEGORIES = ["event", "policy", "news", "benefits", "compliance", "hr", "general"];
  const VALID_VISIBILITIES = ["all", "hq", "management"];
  const category = VALID_CATEGORIES.includes(form.category?.toLowerCase() || "")
    ? form.category.toLowerCase()
    : "general";
  const priority = ["urgent", "high", "normal"].includes(form.priority?.toLowerCase() || "")
    ? form.priority.toLowerCase()
    : "normal";
  const normalizedVis = form.visible_to?.toLowerCase() || "all";
  const visible_to = VALID_VISIBILITIES.includes(normalizedVis)
    ? normalizedVis
    : /admin|manager|lead|director/i.test(normalizedVis)
    ? "management"
    : /hq/i.test(normalizedVis)
    ? "hq"
    : "all";
  const urgent_alert_hours = Math.max(1, Math.min(168, Math.round(Number(form.urgent_alert_hours) || 24)));
  const rawBranchId = isSuperAdmin ? form.branch_id : targetBranch;
  const branch_id =
    rawBranchId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawBranchId))
      ? String(rawBranchId)
      : null;

  return {
    title: form.title.trim(),
    content: form.content.trim(),
    category,
    priority,
    urgent_alert_hours,
    pinned: Boolean(form.pinned),
    visible_to,
    author_name: authorName || form.author_name || "Admin",
    author_role: authorRole || form.author_role || "Corporate Operations",
    branch_id,
  };
}

export async function saveAnnouncementRecord({
  payload,
  editingId,
  userId,
  authorName,
  authorRole,
}: {
  payload: ReturnType<typeof normalizeAnnouncementPayload>;
  editingId: string | null;
  userId?: string | null;
  authorName: string;
  authorRole?: string | null;
}) {
  if (editingId) {
    await api.patch(`/announcements/${encodeURIComponent(editingId)}`, payload);
    if (payload.priority === "urgent" && userId) {
      try {
        await api.post(`/announcements/${encodeURIComponent(editingId)}/acknowledge`);
      } catch {
        // non-blocking
      }
    }

    alertEmployeesAboutAnnouncement({ id: editingId, ...payload } as Announcement, true);
    logActivity({
      module: "announcements",
      action: "updated",
      entityType: "announcement",
      entityId: editingId,
      actorName: authorName,
      actorRole: authorRole || "Unknown",
      description: `Updated announcement "${payload.title}"`,
    });
    return editingId;
  } else {
    const data = await api.post<Announcement>("/announcements", payload);

    if (payload.priority === "urgent" && userId && data?.id) {
      try {
        await api.post(`/announcements/${encodeURIComponent(data.id)}/acknowledge`);
      } catch {
        // non-blocking
      }
    }

    alertEmployeesAboutAnnouncement(data as Announcement, false);
    logActivity({
      module: "announcements",
      action: "created",
      entityType: "announcement",
      entityId: data.id,
      actorName: authorName,
      actorRole: authorRole || "Unknown",
      description: `Published announcement "${payload.title}" (${payload.category})`,
    });
    return data.id;
  }
}

export async function deleteAnnouncementRecord({
  announcement,
  authorName,
  authorRole,
}: {
  announcement: Announcement;
  authorName: string;
  authorRole?: string | null;
}) {
  await api.delete(`/announcements/${encodeURIComponent(announcement.id)}`);

  logActivity({
    module: "announcements",
    action: "deleted",
    entityType: "announcement",
    entityId: announcement.id,
    actorName: authorName,
    actorRole: authorRole || "Unknown",
    description: `Moved announcement "${announcement.title}" to Recycle Bin`,
  });
}

export async function acknowledgeUrgentAnnouncementRecord({
  announcementId,
  userId,
  title,
  authorName,
  authorRole,
}: {
  announcementId: string;
  userId: string;
  title?: string;
  authorName: string;
  authorRole?: string | null;
}) {
  const data = await api.post<{ announcement_id: string }>(`/announcements/${encodeURIComponent(announcementId)}/acknowledge`);

  logActivity({
    module: "announcements",
    action: "updated",
    entityType: "announcement_acknowledgement",
    entityId: announcementId,
    actorName: authorName,
    actorRole: authorRole || "Staff",
    description: `Acknowledged urgent announcement "${title || announcementId}"`,
  });

  return data.announcement_id || announcementId;
}
