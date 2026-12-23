import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
import { toast } from "@/components/Toast";
import { playAnnouncementAlertSound } from "./preferences/alertSounds";
import { getStoredAlertIntervalSeconds } from "./preferences/announcementAlertTypes";
import { AlertCard, alertStackClasses } from "@/components/alerts";

interface UrgentAnnouncement {
  id: string;
  title: string;
  content: string | null;
  category: string;
  published_at: string;
  urgent_alert_hours: number | null;
  author_name?: string | null;
}

const ALERT_INTERVAL_MS = 300000; // 5 minutes
const DEFAULT_URGENT_ALERT_HOURS = 24;

function getUrgentAlertWindowMs(alertHours: number | null) {
  const hours = Number(alertHours);
  return (Number.isFinite(hours) && hours > 0 ? hours : DEFAULT_URGENT_ALERT_HOURS) * 60 * 60 * 1000;
}

function isWithinUrgentAlertWindow(announcement: UrgentAnnouncement): boolean {
  const published = new Date(announcement.published_at).getTime();
  if (Number.isNaN(published)) return false;
  const age = Date.now() - published;
  return age >= 0 && age <= getUrgentAlertWindowMs(announcement.urgent_alert_hours);
}

export default function UrgentAnnouncementAlert() {
  const $ui = useAppUiText();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { role, isAdmin, isBranchAdmin, loading: permissionsLoading } = usePermissions();
  const canManage = isAdmin || isBranchAdmin || (!!role && !["Employee", "Staff"].includes(role.name));
  const mustAcceptUrgentAnnouncements = !permissionsLoading && !canManage && Boolean(user?.id);

  const [announcements, setAnnouncements] = useState<UrgentAnnouncement[]>([]);
  const [acceptedIds, setAcceptedIds] = useState<Set<string>>(new Set());
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState("");
  const lastAlertTimeRef = useRef<Record<string, number>>({});

  const active = useMemo(() => announcements.find((a) => !acceptedIds.has(a.id) && isWithinUrgentAlertWindow(a) && (!user?.email || a.author_name !== user.email)) || null, [announcements, acceptedIds, user?.email]);

  const loadUrgentAnnouncements = useCallback(async () => {
    if (!user?.id || !mustAcceptUrgentAnnouncements) { setAnnouncements([]); setAcceptedIds(new Set()); return; }
    const data = await api.get<{ announcements: UrgentAnnouncement[]; acceptedIds: string[] }>("/announcements/urgent");
    setAnnouncements(data.announcements || []);
    setAcceptedIds(new Set(data.acceptedIds || []));
  }, [user?.id, mustAcceptUrgentAnnouncements]);

  useEffect(() => {
    if (!user?.id || permissionsLoading) return;
    loadUrgentAnnouncements();
    const pollInterval = setInterval(() => { loadUrgentAnnouncements(); }, ALERT_INTERVAL_MS);
    return () => { clearInterval(pollInterval); };
  }, [user?.id, permissionsLoading, mustAcceptUrgentAnnouncements, loadUrgentAnnouncements]);

  const intervalSec = getStoredAlertIntervalSeconds();

  useEffect(() => {
    if (!mustAcceptUrgentAnnouncements || !active) return;
    const intervalMs = intervalSec === 0 ? Infinity : Math.max(5000, intervalSec * 1000);
    const triggerAlert = async () => {
      const now = Date.now();
      const last = lastAlertTimeRef.current[active.id] || 0;
      if (last > 0 && intervalSec === 0) return;
      if (now - last < (intervalMs === Infinity ? 1000 : intervalMs - 1000)) return;
      lastAlertTimeRef.current[active.id] = now;
      await playAnnouncementAlertSound();
    };
    triggerAlert();
    if (intervalMs !== Infinity) {
      const timer = window.setInterval(triggerAlert, intervalMs);
      return () => window.clearInterval(timer);
    }
  }, [active, mustAcceptUrgentAnnouncements, intervalSec]);

  const accept = async () => {
    if (!active || !user?.id || accepting) return;
    setAccepting(true);
    setAcceptError("");
    try {
      await api.post(`/announcements/${active.id}/acknowledge`);
      setAcceptedIds((prev) => new Set([...prev, active.id]));
      toast(appUiText("Acknowledged"), appUiText("You acknowledged \"{{value0}}\"", { value0: (active.title) }), "success");
    } catch (err: any) {
      setAcceptError(err.message || "Failed to accept announcement.");
    } finally {
      setAccepting(false);
    }
  };

  if (!active) return null;

  const content = active.content?.replace(/<[^>]*>?/gm, "").trim();

  return (
    <div className={alertStackClasses("bottom")}>
      <AlertCard
        title={active.title}
        message={content ? <span className="line-clamp-3">{$ui(content)}</span> : undefined}
        actions={[
          { id: "accept", label: accepting ? $ui("Accepting...") : $ui("Accept Now"), onClick: accept, disabled: accepting },
          { id: "view", label: $ui("View"), tone: "muted", onClick: () => navigate(`/announcements?highlight=${active.id}`) },
        ]}
      >
        <p className="mt-1 text-xs font-medium text-destructive dark:text-red-400">{$ui("Urgent announcement — Action required")}</p>
        {acceptError && <p className="text-xs text-destructive dark:text-red-400">{acceptError}</p>}
      </AlertCard>
    </div>
  );
}
