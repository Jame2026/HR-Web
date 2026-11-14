import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { useAuth } from "@/features/auth";
import { usePermissions } from "@/features/auth";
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

const QUICK_ACTIONS = [
  { label: "Log Attendance", icon: "ri-fingerprint-line", note: "Check in / out", color: "bg-emerald-500", path: "/self-service?tab=checkin" },
  { label: "Submit Leave", icon: "ri-calendar-event-line", note: "Request time off", color: "bg-amber-500", path: "/self-service?tab=leave" },
];

export default function SelfServiceHome() {
  const $ui = useAppUiText();
  const { user } = useAuth();
  const { can } = usePermissions();
  const { unreadCount } = useUnreadNotifications();
  const [me, setMe] = useState<MyEmployee | null>(null);
  const [loading, setLoading] = useState(true);
  const [myLeave, setMyLeave] = useState<any[]>([]);
  const [todayAttendance, setTodayAttendance] = useState<any | null>(null);
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // Guard: only fetch once per mount regardless of how many times `can` re-renders
  const hasFetched = useRef(false);

  useEffect(() => {
    if (!user?.email || hasFetched.current) return;
    hasFetched.current = true;

    (async () => {
      try {
        const data = await api.get<{ employee: MyEmployee | null; leaveRequests: any[]; attendance: any; announcements: any[] }>("/dashboard/me");
        setMe(data.employee);
        setMyLeave(data.leaveRequests || []);
        setTodayAttendance(data.attendance || null);
        setAnnouncements(can("announcements") ? data.announcements || [] : []);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  const displayName = me
    ? (me.display_name?.trim() || me.full_name?.trim() || `${me.last_name} ${me.first_name}`.trim())
    : (user?.user_metadata?.display_name as string) || user?.email?.split("@")[0] || "there";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="w-10 h-10 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F8F7]">
      {/* Hero */}
      <section className="relative bg-gradient-to-b from-primary via-primary to-[#74C8EC] text-white">
        <div className="px-6 lg:px-10 pt-10 pb-16">
          <p className="text-white/70 text-sm">{greeting},</p>
          <h1 className="text-3xl md:text-5xl font-bold leading-tight tracking-tight mt-1">{displayName}</h1>
          {me && (
            <p className="text-white/80 text-sm mt-3">{me.role}{" "}{$ui("&middot;")}{" "}{me.department}{" "}{$ui("&middot;")}{" "}{me.branches?.name || $ui("HQ")}</p>
          )}
        </div>
      </section>

      {/* Quick Actions */}
      <section className="px-6 lg:px-10 pt-8">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.label}
              to={action.path}
              className="bg-white rounded-2xl p-5 border border-border hover:border-primary/20 hover:shadow-sm transition-all flex items-center gap-4"
            >
              <div className={`w-11 h-11 rounded-xl ${action.color} flex items-center justify-center shrink-0`}>
                <i className={`${action.icon} text-white text-lg`} />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-foreground">{$ui(action.label)}</p>
                <p className="text-[11px] text-muted-foreground">{action.note}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* My Status Cards */}
      <section className="px-6 lg:px-10 py-10 md:py-14">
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
        <section className="px-6 lg:px-10 pb-12">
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
                <span className={`text-xs px-2.5 py-1 rounded-full font-semibold capitalize ${
                  l.status === "approved" ? "bg-emerald-50 text-emerald-700" :
                  l.status === "rejected" ? "bg-rose-50 text-rose-700" :
                  "bg-amber-50 text-amber-700"
                }`}>
                  {l.status}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Announcements */}
      {announcements.length > 0 && (
        <section className="px-6 lg:px-10 pb-14">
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
