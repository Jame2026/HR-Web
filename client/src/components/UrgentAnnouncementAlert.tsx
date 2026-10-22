import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/hooks/usePermissions";
import { toast } from "@/components/Toast";
import { playAnnouncementAlertSound } from "@/lib/alertSounds";
import { getStoredAlertIntervalSeconds } from "@/lib/announcementAlertTypes";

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
    const [{ data: urgentData }, { data: ackData }] = await Promise.all([
      supabase.from("announcements").select("id, title, content, category, published_at, urgent_alert_hours, author_name").eq("priority", "urgent").is("deleted_at", null).order("published_at", { ascending: false }),
      supabase.from("announcement_acknowledgements").select("announcement_id").eq("user_id", user.id),
    ]);
    setAnnouncements((urgentData || []) as UrgentAnnouncement[]);
    setAcceptedIds(new Set((ackData || []).map((row) => row.announcement_id)));
  }, [user?.id, mustAcceptUrgentAnnouncements]);

  useEffect(() => {
    if (!user?.id || permissionsLoading) return;
    loadUrgentAnnouncements();
    const channel = supabase.channel("urgent-announcements-alert")
      .on("postgres_changes", { event: "*", schema: "public", table: "announcements" }, () => loadUrgentAnnouncements())
      .on("postgres_changes", { event: "*", schema: "public", table: "announcement_acknowledgements" }, () => loadUrgentAnnouncements())
      .subscribe();
    const pollInterval = setInterval(() => { loadUrgentAnnouncements(); }, ALERT_INTERVAL_MS);
    return () => { supabase.removeChannel(channel); clearInterval(pollInterval); };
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
      const { error } = await supabase.from("announcement_acknowledgements").insert({ announcement_id: active.id, user_id: user.id });
      if (error) throw error;
      setAcceptedIds((prev) => new Set([...prev, active.id]));
      toast("Acknowledged", `You acknowledged "${active.title}"`, "success");
    } catch (err: any) {
      setAcceptError(err.message || "Failed to accept announcement.");
    } finally {
      setAccepting(false);
    }
  };

  if (!active) return null;

  return (
    <div className="fixed top-0 left-0 right-0 z-[9999] bg-gradient-to-r from-red-600 via-rose-600 to-amber-600 text-white shadow-2xl border-b-2 border-red-800 animate-in slide-in-from-top duration-300">
      <div className="max-w-7xl mx-auto px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="shrink-0 w-9 h-9 rounded-full bg-white/20 flex items-center justify-center animate-pulse"><i className="ri-alarm-warning-fill text-lg text-white" /></div>
          <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-white animate-ping" />
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/90">Urgent announcement — Action required</p>
              </div>
              <div className="flex items-baseline gap-2 min-w-0 mt-0.5">
                <h3 className="text-[14px] font-bold leading-tight truncate">{active.title}</h3>
                {active.content && <p className="hidden sm:block text-[12px] text-white/80 truncate max-w-xs">{active.content.replace(/<[^>]*>?/gm, "")}</p>}
              </div>
              {acceptError && <p className="text-[11px] text-white font-semibold mt-0.5">{acceptError}</p>}
            </div>
            <div className="flex gap-2 shrink-0">
              <button type="button" onClick={accept} disabled={accepting} className="px-4 py-2 rounded-lg bg-white text-red-700 text-[13px] font-extrabold hover:bg-red-50 active:scale-95 disabled:opacity-70 transition-transform cursor-pointer shadow">
                {accepting ? "Accepting..." : "Accept Now"}
              </button>
              <Link to={`/announcements?highlight=${active.id}`} className="px-3 py-2 rounded-lg bg-white/15 text-white text-[12px] font-semibold hover:bg-white/25 transition-colors">View</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
