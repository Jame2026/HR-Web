import React, { useState, useEffect } from "react";
import { api } from "@/shared/lib/apiClient";
import { OutsideWorkCard, type OutsideWorkRecord } from "./outside-work/OutsideWorkCard";
import { OutsideWorkActiveBanner } from "./outside-work/OutsideWorkActiveBanner";
import { OutsideWorkStats } from "./outside-work/OutsideWorkStats";
import { MediaLightboxModal } from "./outside-work/MediaLightboxModal";

interface Props {
  employeeId: string;
}

const MONTHS_SHORT = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

export default function WorkOutsideTab({ employeeId }: Props) {
  const [records, setRecords] = useState<OutsideWorkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMonth, setFilterMonth] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [lightbox, setLightbox] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [activeRecord, setActiveRecord] = useState<OutsideWorkRecord | null>(null);

  useEffect(() => {
    if (!employeeId) return;
    setLoading(true);
    let cancelled = false;
    void (async () => {
      try {
        const data = await api.get<OutsideWorkRecord[]>(`/working-outside?employeeId=${encodeURIComponent(employeeId)}`);
        if (cancelled) return;
        setActiveRecord(data.find((record) => record.work_status === "checked_in") || null);
        const filtered = data.filter((record) => {
          if (!record.work_checked_in_at) return false;
          const date = new Date(record.work_checked_in_at);
          const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
          return yearMonth === filterMonth;
        }).sort((a, b) => new Date(b.work_checked_in_at || 0).getTime() - new Date(a.work_checked_in_at || 0).getTime());
        setRecords(filtered);
      } catch (error) {
        if (!cancelled) {
          console.error("Failed to load outside-work history", error);
          setActiveRecord(null);
          setRecords([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [employeeId, filterMonth]);

  const totalDuration = records.reduce((sum, r) => {
    if (r.work_checked_in_at && r.work_checked_out_at) {
      return sum + (new Date(r.work_checked_out_at).getTime() - new Date(r.work_checked_in_at).getTime());
    }
    return sum;
  }, 0);

  const totalHours = totalDuration / 3600000;
  const completedCount = records.filter((r) => r.work_status === "checked_out").length;

  const monthOptions: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const val = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    monthOptions.push({ value: val, label: `${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}` });
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="w-7 h-7 border-2 border-[#253C7D] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Active outside work banner */}
      {activeRecord && <OutsideWorkActiveBanner activeRecord={activeRecord} />}

      {/* Header + Month filter (Desktop/Tablet only) */}
      <div className="hidden sm:flex sm:flex-wrap sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <i className="ri-map-pin-user-line text-[#253C7D] dark:text-blue-400" />
          <span className="text-sm font-bold text-gray-800 dark:text-slate-100">Outside Work History</span>
        </div>
        <select
          value={filterMonth}
          onChange={(e) => setFilterMonth(e.target.value)}
          className="px-3 py-2 border border-gray-200 dark:border-slate-800 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-[#253C7D]/30 dark:focus:ring-blue-500/30 cursor-pointer"
        >
          {monthOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* Stats */}
      <OutsideWorkStats
        totalDays={records.length}
        completedCount={completedCount}
        totalHours={totalHours}
      />

      {/* Records */}
      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 bg-slate-50/80 dark:bg-slate-800/40 rounded-2xl text-slate-400 dark:text-slate-500 border border-slate-100 dark:border-slate-800">
          <i className="ri-map-pin-user-line text-3xl mb-2 text-slate-300 dark:text-slate-600" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Coming Soon</p>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">No outside work records found for this period</p>
        </div>
      ) : (
        <div className="space-y-3">
          {records.map((r) => (
            <OutsideWorkCard
              key={r.id}
              record={r}
              onOpenLightbox={(url, type) => setLightbox({ url, type })}
            />
          ))}
        </div>
      )}

      {/* Lightbox popup */}
      <MediaLightboxModal
        lightbox={lightbox}
        onClose={() => setLightbox(null)}
      />
    </div>
  );
}
