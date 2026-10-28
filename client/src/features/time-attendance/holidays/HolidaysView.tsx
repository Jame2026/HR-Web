import { FormEvent, useMemo, useState } from "react";
import { toast } from "@/components/Toast";
import { useHolidays } from "@/hooks/useHolidays";
import { usePermissions } from "@/hooks/usePermissions";
import type { Holiday } from "@/services/holidays/holidaysService";
import { HolidaySettingsView } from "./HolidaySettingsView";

interface HolidaysViewProps { onBackToLeave?: () => void; }
interface HolidayForm { date: string; name: string; localName: string; paid: boolean; }

export function HolidaysView({ onBackToLeave }: HolidaysViewProps) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(new URLSearchParams(window.location.search).get("view") === "settings");
  const [form, setForm] = useState<HolidayForm>({ date: `${year}-01-01`, name: "", localName: "", paid: true });
  const { holidays, loading, syncing, syncYear, addHoliday, removeHoliday } = useHolidays(null, year);
  const { can, isSuperAdmin } = usePermissions();
  const canManage = isSuperAdmin || can("leave-calendar");
  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? holidays.filter((item) => [item.name, item.local_name, item.date].some((value) => value?.toLowerCase().includes(query))) : holidays;
  }, [holidays, search]);
  const changeYear = (next: number) => { setYear(next); setForm((current) => ({ ...current, date: `${next}-01-01` })); };
  const sync = async () => {
    const result = await syncYear(year);
    toast(result.success ? "Synced" : "Sync failed", result.success ? `${result.count} holidays loaded for ${year}` : result.error ?? "Unable to sync holidays", result.success ? "success" : "error");
  };
  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.date || !form.name.trim()) return toast("Required", "Date and name are required", "warning");
    const result = await addHoliday({ date: form.date, name: form.name.trim(), local_name: form.localName.trim() || null, is_paid: form.paid, year: Number(form.date.slice(0, 4)) || year });
    if (!result.success) return toast("Error", result.error ?? "Unable to add holiday", "error");
    setForm({ date: `${year}-01-01`, name: "", localName: "", paid: true }); toast("Added", "Holiday saved", "success");
  };
  const remove = async (item: Holiday) => {
    if (!confirm(`Remove ${item.name}?`)) return;
    const result = await removeHoliday(item.id ?? item.date, year);
    if (!result.success) toast("Error", result.error ?? "Unable to remove holiday", "error");
  };
  if (settingsOpen) return <HolidaySettingsView onBack={() => setSettingsOpen(false)} />;
  return <main className="min-h-screen bg-[#F8F9FB] p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-8">
    <header className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold text-[#5A6A85]">Holidays</h1><p className="text-sm text-slate-500">Public holidays for {year}</p></div><div className="flex gap-2">{onBackToLeave && <button type="button" onClick={onBackToLeave} className="rounded border px-3 py-2 text-xs">Leave hub</button>}<button type="button" onClick={() => setSettingsOpen(true)} className="rounded border px-3 py-2 text-xs">Type settings</button>{canManage && <button type="button" disabled={syncing} onClick={() => void sync()} className="rounded bg-[#1668A1] px-3 py-2 text-xs text-white">{syncing ? "Syncing…" : "Sync official holidays"}</button>}</div></header>
    <section className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900"><button type="button" onClick={() => changeYear(year - 1)} className="rounded border px-3 py-2">←</button><strong>{year}</strong><button type="button" onClick={() => changeYear(year + 1)} className="rounded border px-3 py-2">→</button><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search holidays" className="ml-auto rounded border px-3 py-2 text-sm" /></section>
    {canManage && <form onSubmit={(event) => void add(event)} className="mb-6 grid gap-3 rounded-xl border bg-white p-4 dark:bg-slate-900 sm:grid-cols-5"><input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="rounded border p-2 text-sm" /><input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Holiday name" className="rounded border p-2 text-sm" /><input value={form.localName} onChange={(event) => setForm({ ...form, localName: event.target.value })} placeholder="Local name" className="rounded border p-2 text-sm" /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.paid} onChange={(event) => setForm({ ...form, paid: event.target.checked })} /> Paid day</label><button className="rounded bg-[#1668A1] px-3 py-2 text-sm text-white">Add holiday</button></form>}
    <section className="overflow-hidden rounded-xl border bg-white dark:bg-slate-900"><table className="w-full text-left text-sm"><thead className="bg-slate-50 dark:bg-slate-800"><tr><th className="p-3">Date</th><th className="p-3">Holiday</th><th className="p-3">Local name</th><th className="p-3">Paid</th>{canManage && <th className="p-3" />}</tr></thead><tbody>{loading ? <tr><td colSpan={5} className="p-6 text-center">Loading holidays…</td></tr> : visible.length ? visible.map((item) => <tr key={item.id ?? item.date} className="border-t"><td className="p-3">{item.date}</td><td className="p-3 font-medium">{item.name}</td><td className="p-3">{item.local_name ?? "—"}</td><td className="p-3">{item.is_paid ? "Yes" : "No"}</td>{canManage && <td className="p-3 text-right"><button type="button" onClick={() => void remove(item)} className="text-rose-600">Remove</button></td>}</tr>) : <tr><td colSpan={5} className="p-6 text-center text-slate-500">No holidays found.</td></tr>}</tbody></table></section>
  </main>;
}
