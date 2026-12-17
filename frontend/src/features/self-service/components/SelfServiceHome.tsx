import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { formatKhmerFullName } from "@/shared/lib/employeeName";
import { useAuth, usePermissions } from "@/features/auth";
import { useUnreadNotifications } from "@/features/notifications-announcements";

interface MyEmployee {
  id: string;
  first_name: string;
  last_name: string;
  display_name?: string | null;
  full_name?: string | null;
  role: string;
  department: string;
  avatar_url: string | null;
  branches: { name: string } | null;
}

interface LeaveToday {
  id: string;
  typeCode: string;
  typeName: string;
  color: string;
  status: "approved" | "pending";
  portion: "FULL" | "AM" | "PM";
}

interface HomeData {
  me: MyEmployee | null;
  leaveRequests: any[];
  attendance: any;
  announcements: any[];
  leaveToday: LeaveToday | null;
}

let cachedHome: { email: string; data: HomeData } | null = null;

function getGreeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function leaveStatusBadgeClass(status: string): string {
  if (status === "approved") return "bg-emerald-50 text-emerald-700";
  if (status === "rejected") return "bg-rose-50 text-rose-700";
  return "bg-amber-50 text-amber-700";
}

export default function SelfServiceHome() {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const { can } = usePermissions();
  const { unreadCount } = useUnreadNotifications();

  const initialCached = cachedHome?.email === (user?.email || null) ? cachedHome.data : null;

  const [me, setMe] = useState<MyEmployee | null>(initialCached?.me ?? null);
  const [loading, setLoading] = useState(!initialCached);
  const [error, setError] = useState<string | null>(null);
  const [myLeave, setMyLeave] = useState<any[]>(initialCached?.leaveRequests ?? []);
  const [todayAttendance, setTodayAttendance] = useState<any>(initialCached?.attendance ?? null);
  const [announcements, setAnnouncements] = useState<any[]>(initialCached?.announcements ?? []);
  const [leaveToday, setLeaveToday] = useState<LeaveToday | null>(initialCached?.leaveToday ?? null);

  const hasFetched = useRef(false);

  useEffect(() => {
    if (!user?.email) return;

    const isCached = cachedHome?.email === user.email;
    // If we have cached data, show it immediately and refresh in the background.
    if (isCached) {
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    if (hasFetched.current && isCached) {
      // Already fetched this session; skip duplicate network call.
      return;
    }
    hasFetched.current = true;

    let cancelled = false;
    void (async () => {
      try {
        const data = await api.get<{ employee: MyEmployee | null; leaveRequests: any[]; attendance: any; announcements: any[]; leaveToday: LeaveToday | null }>("/dashboard/me");
        if (cancelled) return;
        const next: HomeData = {
          me: data.employee ?? null,
          leaveRequests: data.leaveRequests || [],
          attendance: data.attendance || null,
          announcements: can("announcements") ? data.announcements || [] : [],
          leaveToday: data.leaveToday ?? null,
        };
        setMe(next.me);
        setMyLeave(next.leaveRequests);
        setTodayAttendance(next.attendance);
        setAnnouncements(next.announcements);
        setLeaveToday(next.leaveToday);
        cachedHome = { email: user.email, data: next };
        setError(null);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || "Failed to load dashboard");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  const displayName = me
    ? formatKhmerFullName(me)
    : (user?.user_metadata?.display_name as string) || user?.email?.split("@")[0] || "there";
  const greeting = getGreeting(new Date().getHours());

  if (loading && !cachedHome) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error && !me && myLeave.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-2">
          <p className="text-sm text-destructive">{error}</p>
          <button
            type="button"
            onClick={() => {
              hasFetched.current = false;
              cachedHome = null;
              setLoading(true);
              setError(null);
            }}
            className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded cursor-pointer"
          >
            {$ui("Retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F7]">
      {/* Hero */}
      <section className="relative bg-gradient-to-b from-primary via-primary to-[#74C8EC] text-white">
        <div className="px-3 sm:px-4 lg:px-5 pt-10 pb-16">
          <p className="text-white/70 text-sm">{greeting},</p>
          <h1 className="text-3xl md:text-5xl font-bold leading-tight tracking-tight mt-1">{displayName}</h1>
          {me && (
            <p className="text-white/80 text-sm mt-3">{me.role}{" "}{$ui("&middot;")}{" "}{me.department}{" "}{$ui("&middot;")}{" "}{me.branches?.name || $ui("HQ")}</p>
          )}
          {leaveToday && (
            <output
              className="mt-4 inline-flex flex-wrap items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-semibold shadow-2xs backdrop-blur"
              style={
                leaveToday.status === "approved"
                  ? { backgroundColor: "rgba(255,255,255,0.95)", borderColor: leaveToday.color, color: leaveToday.color }
                  : { backgroundColor: "rgba(255,255,255,0.85)", borderColor: leaveToday.color, borderStyle: "dashed", color: leaveToday.color }
              }
            >
              <i className={leaveToday.status === "approved" ? "ri-calendar-check-line" : "ri-time-line"} aria-hidden="true" />
              <span>
                {leaveToday.status === "approved"
                  ? $ui("On leave today – {{value0}}", { value0: leaveToday.typeName })
                  : $ui("Leave pending today – {{value0}}", { value0: leaveToday.typeName })}
                {leaveToday.portion !== "FULL" ? ` (${leaveToday.portion})` : ""}
              </span>
            </output>
          )}
        </div>
      </section>

      {/* My Status Cards */}
      <section className="px-3 sm:px-4 lg:px-5 py-10 md:py-14">
        <h2 className="text-xl md:text-2xl font-bold text-[#1A1A1A] mb-6">{$ui("My Overview")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-5 border border-border">
            <i className="ri-fingerprint-line text-primary text-xl mb-3 block w-8 h-8 flex items-center justify-center" />
            <p className="text-lg font-bold text-foreground capitalize">{todayAttendance?.status || $ui("Not checked in")}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{$ui("Today's Attendance")}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-border">
            <i className="ri-calendar-event-line text-amber-600 text-xl mb-3 block w-8 h-8 flex items-center justify-center" />
            <p className="text-lg font-bold text-foreground">{myLeave.filter((l) => l.status === "pending").length}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{$ui("Pending Leave Requests")}</p>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-border">
            <i className="ri-notification-3-line text-rose-600 text-xl mb-3 block w-8 h-8 flex items-center justify-center" />
            <p className="text-lg font-bold text-foreground">{unreadCount}</p>
            <p className="text-[11px] text-muted-foreground mt-1">{$ui("Unread Notifications")}</p>
          </div>
        </div>
      </section>

      {/* My Leave Requests */}
      {myLeave.length > 0 && (
        <section className="px-3 sm:px-4 lg:px-5 pb-12">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-[#1A1A1A]">{$ui("My Leave Requests")}</h2>
            <Link to="/self-service?tab=leave" className="text-xs text-primary font-bold hover:underline">{$ui("View All")}</Link>
          </div>
          <div className="bg-white rounded-2xl border border-border divide-y divide-gray-50 overflow-hidden">
            {myLeave.map((l) => (
              <div key={l.id} className="p-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground capitalize">{l.leave_type}{" "}{$ui("Leave")}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{l.start_date}{" "}{$ui("to")}{" "}{l.end_date}</p>
                </div>
                <span className={`text-xs px-2.5 py-1 rounded-full font-semibold capitalize ${leaveStatusBadgeClass(l.status)}`}>
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="px-3 sm:px-4 lg:px-5 pb-14">
          <h2 className="text-lg font-bold text-[#1A1A1A] mb-4">{$ui("Announcements")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {announcements.map((a) => (
              <div key={a.id} className="bg-white rounded-2xl p-5 border border-border">
                <h3 className="text-sm font-bold text-foreground line-clamp-1">{a.title}</h3>
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.content}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
