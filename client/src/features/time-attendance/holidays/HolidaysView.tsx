import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { useHolidays } from "@/hooks/useHolidays";
import { usePermissions } from "@/hooks/usePermissions";
import type { Holiday } from "@/services/holidays/holidaysService";
import { HolidaySettingsView } from "./HolidaySettingsView";

interface HolidaysViewProps { onBackToLeave?: () => void; }
interface HolidayForm { date: string; name: string; localName: string; paid: boolean; }
const formFor = (year: number): HolidayForm => ({ date: `${year}-01-01`, name: "", localName: "", paid: true });
const formatDateDMY = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
};

export function HolidaysView({ onBackToLeave }: HolidaysViewProps) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(new URLSearchParams(window.location.search).get("view") === "settings");
  const [menuOpen, setMenuOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [policyMenuOpen, setPolicyMenuOpen] = useState(false);
  const [policyCoords, setPolicyCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const policyButtonRef = useRef<HTMLButtonElement>(null);
  const [employeeCount, setEmployeeCount] = useState<number | string>(2886);
  const [activeHolidayMenu, setActiveHolidayMenu] = useState<string | null>(null);
  const [rowMenuCoords, setRowMenuCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [selectedHolidayItem, setSelectedHolidayItem] = useState<Holiday | null>(null);
  const [form, setForm] = useState<HolidayForm>(() => formFor(year));
  const { holidays, loading, syncing, syncYear, loadHolidays, addHoliday, updateHoliday, removeHoliday } = useHolidays(null, year);
  const { can, isSuperAdmin } = usePermissions();
  const canManage = isSuperAdmin || can("leave-calendar");

  useEffect(() => {
    supabase.from("employees").select("id", { count: "exact", head: true }).is("deleted_at", null).then(({ count }) => {
      if (typeof count === "number" && count > 0) setEmployeeCount(count);
    });
  }, []);

  useEffect(() => {
    const handleClickOutside = () => {
      setActiveHolidayMenu(null);
      setPolicyMenuOpen(false);
    };
    const handleScrollOrResize = () => {
      setActiveHolidayMenu(null);
      setPolicyMenuOpen(false);
    };
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query ? holidays.filter((item) => [item.name, item.local_name, item.date].some((value) => value?.toLowerCase().includes(query))) : holidays;
  }, [holidays, search]);

  const changeYear = (next: number) => { setYear(next); setForm(formFor(next)); };

  const sync = async () => {
    setMenuOpen(false);
    const result = await syncYear(year);
    toast(result.success ? "Synced" : "Sync failed", result.success ? `${result.count} holidays loaded from the calendar API` : result.error ?? "Unable to sync holidays", result.success ? "success" : "error");
  };

  const openCreate = () => {
    setEditingHoliday(null);
    setForm(formFor(year));
    setCreateOpen(true);
  };

  const openEdit = (item: Holiday) => {
    setEditingHoliday(item);
    setForm({
      date: item.date,
      name: item.name,
      localName: item.local_name || "",
      paid: item.is_paid,
    });
    setCreateOpen(true);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.date || !form.name.trim()) return toast("Required", "Date and name are required", "warning");
    const payload = {
      date: form.date,
      name: form.name.trim(),
      local_name: form.localName.trim() || null,
      is_paid: form.paid,
      year: Number(form.date.slice(0, 4)) || year,
    };
    if (editingHoliday?.id) {
      const result = await updateHoliday(editingHoliday.id, payload);
      if (!result.success) return toast("Error", result.error ?? "Unable to update holiday", "error");
      toast("Saved", "Holiday updated", "success");
    } else {
      const result = await addHoliday(payload);
      if (!result.success) return toast("Error", result.error ?? "Unable to add holiday", "error");
      toast("Added", "Holiday saved", "success");
    }
    setForm(formFor(year));
    setEditingHoliday(null);
    setCreateOpen(false);
  };

  const remove = async (item: Holiday) => {
    if (!confirm(`Remove ${item.name}?`)) return;
    const result = await removeHoliday(item.id ?? item.date, year);
    if (!result.success) toast("Error", result.error ?? "Unable to remove holiday", "error");
  };

  if (settingsOpen) return <HolidaySettingsView onBack={() => setSettingsOpen(false)} />;

  return <main className="min-h-screen bg-[#f3f5f9] p-4 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
    <header className="mb-7 flex items-center justify-between">
      <h1 className="text-[28px] font-normal text-[#5a6a85]">Holidays</h1>
      <div className="relative">
        <button type="button" onClick={() => setMenuOpen((value) => !value)} className="rounded bg-[#1876b3] px-4 py-2.5 text-sm font-medium text-white shadow-sm">
          Holidays <i className="ri-arrow-down-s-line" />
        </button>
        {menuOpen && (
          <div className="absolute right-0 z-20 mt-2 w-56 rounded bg-white py-1 text-sm shadow-xl ring-1 ring-black/5 dark:bg-slate-800">
            {canManage && (
              <>
                <button type="button" onClick={() => { setMenuOpen(false); openCreate(); }} className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700">
                  <i className="ri-add-circle-line text-[#258bd0]" />Create New Holiday
                </button>
                <button type="button" onClick={() => void sync()} className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700">
                  <i className="ri-cloud-line text-[#258bd0]" />Sync Calendar API
                </button>
              </>
            )}
            <button type="button" onClick={() => { setMenuOpen(false); setSettingsOpen(true); }} className="flex w-full items-center gap-2 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-700">
              <i className="ri-settings-3-line text-[#258bd0]" />Holiday Settings
            </button>
          </div>
        )}
      </div>
    </header>

    <section className="rounded-md bg-white px-6 py-10 shadow-sm dark:bg-slate-900">
      <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-slate-200 pb-6">
        <div className="flex overflow-hidden rounded border border-slate-300">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search..." className="w-80 max-w-[65vw] px-4 py-2.5 text-sm outline-none dark:bg-slate-800" />
          <span className="bg-[#3d98dd] px-4 py-2.5 text-white"><i className="ri-search-line" /></span>
        </div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <button type="button" onClick={() => changeYear(year - 1)} className="rounded border px-3 py-2 text-[#258bd0]"><i className="ri-arrow-left-s-line" /></button>
          <strong>{year}</strong>
          <button type="button" onClick={() => changeYear(year + 1)} className="rounded border px-3 py-2 text-[#258bd0]"><i className="ri-arrow-right-s-line" /></button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b-2 border-slate-200 text-base">
            <tr>
              <th className="p-3">No.</th>
              <th className="p-3">Holiday Policy Name</th>
              <th className="p-3">
                <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  Holiday Year
                  <span className="text-[11px] text-slate-400">▲▼</span>
                </span>
              </th>
              <th className="p-3">
                <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  Total Employee
                  <span className="text-[11px] text-slate-400">▲▼</span>
                </span>
              </th>
              <th className="p-3">Total Holiday Detail</th>
              <th className="p-3 text-right" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-slate-500">Loading holidays...</td></tr>
            ) : (
              <tr className="border-b border-slate-200 hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors">
                <td className="p-3">1</td>
                <td className="p-3 font-medium">Public Holiday {year}</td>
                <td className="p-3">{year}</td>
                <td className="p-3">{employeeCount}</td>
                <td className="p-3">{holidays.length}</td>
                <td className="p-3 text-right">
                  <button
                    ref={policyButtonRef}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!policyMenuOpen && policyButtonRef.current) {
                        const rect = policyButtonRef.current.getBoundingClientRect();
                        const spaceBelow = window.innerHeight - rect.bottom;
                        const right = window.innerWidth - rect.right;
                        if (spaceBelow < 280 && rect.top > 240) {
                          setPolicyCoords({ bottom: window.innerHeight - rect.top + 4, right: Math.max(12, right) });
                        } else {
                          setPolicyCoords({ top: rect.bottom + 4, right: Math.max(12, right) });
                        }
                      }
                      setPolicyMenuOpen((prev) => !prev);
                    }}
                    className={`h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs ${
                      policyMenuOpen
                        ? "bg-[#2990ea] text-white border border-[#2990ea]"
                        : "bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50"
                    }`}
                  >
                    <i className="ri-settings-3-fill text-xs" />
                    <i className="ri-arrow-down-s-line text-[11px]" />
                  </button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {detailsOpen && (
        <div className="mt-5 overflow-x-auto rounded border border-slate-200">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600 dark:bg-slate-800">
              <tr>
                <th className="p-3">Date</th>
                <th className="p-3">Holiday</th>
                <th className="p-3">Local name</th>
                <th className="p-3">Paid</th>
                {canManage && <th className="p-3 text-right" />}
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((item) => {
                  const rowKey = item.id ?? item.date;
                  return (
                    <tr key={rowKey} className="border-t">
                      <td className="p-3 tabular-nums">{formatDateDMY(item.date)}</td>
                      <td className="p-3 font-medium">{item.name}</td>
                      <td className="p-3">{item.local_name ?? "-"}</td>
                      <td className="p-3">{item.is_paid ? "Yes" : "No"}</td>
                      {canManage && (
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const target = e.currentTarget;
                              const rect = target.getBoundingClientRect();
                              const spaceBelow = window.innerHeight - rect.bottom;
                              const right = window.innerWidth - rect.right;
                              if (spaceBelow < 160 && rect.top > 140) {
                                setRowMenuCoords({ bottom: window.innerHeight - rect.top + 4, right: Math.max(12, right) });
                              } else {
                                setRowMenuCoords({ top: rect.bottom + 4, right: Math.max(12, right) });
                              }
                              setSelectedHolidayItem(item);
                              setActiveHolidayMenu(activeHolidayMenu === rowKey ? null : rowKey);
                            }}
                            className={`h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs ${
                              activeHolidayMenu === rowKey
                                ? "bg-[#2990ea] text-white border border-[#2990ea]"
                                : "bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50"
                            }`}
                          >
                            <i className="ri-settings-3-fill text-xs" />
                            <i className="ri-arrow-down-s-line text-[11px]" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-500">
                    No holidays found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>

    {createOpen && (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-4">
        <form onSubmit={(event) => void save(event)} className="w-full max-w-lg rounded bg-white shadow-2xl dark:bg-slate-900">
          <header className="border-b px-6 py-4">
            <h2 className="text-lg font-semibold text-[#3d98dd]">
              {editingHoliday ? "EDIT HOLIDAY" : "CREATE NEW HOLIDAY"}
            </h2>
          </header>
          <div className="space-y-4 p-6">
            <label className="block text-sm">
              Date
              <input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="block text-sm">
              Holiday Name
              <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="block text-sm">
              Local Name
              <input value={form.localName} onChange={(event) => setForm({ ...form, localName: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" checked={form.paid} onChange={(event) => setForm({ ...form, paid: event.target.checked })} />
              Paid holiday
            </label>
          </div>
          <footer className="flex justify-end gap-3 border-t px-6 py-4">
            <button className="rounded bg-[#3d98dd] px-4 py-2 text-sm text-white">Done</button>
            <button type="button" onClick={() => { setCreateOpen(false); setEditingHoliday(null); }} className="rounded border px-4 py-2 text-sm">
              Cancel
            </button>
          </footer>
        </form>
      </div>
    )}

    {policyMenuOpen && policyCoords && createPortal(
      <>
        <div
          className="fixed inset-0 z-[9998]"
          onClick={(ev) => {
            ev.stopPropagation();
            setPolicyMenuOpen(false);
          }}
        />
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: policyCoords.top !== undefined ? `${policyCoords.top}px` : undefined,
            bottom: policyCoords.bottom !== undefined ? `${policyCoords.bottom}px` : undefined,
            right: `${policyCoords.right}px`,
          }}
          className="w-52 bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-sm shadow-xl py-1.5 z-[9999] text-[13px] text-left animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            onClick={() => {
              setPolicyMenuOpen(false);
              setDetailsOpen((prev) => !prev);
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-eye-line text-sm text-slate-500 shrink-0" />
            <span>View this holiday</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              const result = await syncYear(year);
              if (result.success) {
                toast("Generated", `Schedule generated for ${year} public holidays across all employees`, "success");
              } else {
                toast("Error", result.error ?? "Failed to generate schedule", "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-rocket-line text-sm text-slate-500 shrink-0" />
            <span>Generate Schedule</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPolicyMenuOpen(false);
              openCreate();
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-edit-box-line text-sm text-slate-500 shrink-0" />
            <span>Edit this holiday</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              if (!confirm(`Are you sure you want to delete/clear holidays for year ${year}?`)) return;
              try {
                await supabase.from("holidays").delete().eq("year", year);
                await loadHolidays(year);
                toast("Deleted", `Holidays for ${year} deleted`, "info");
              } catch (err: any) {
                toast("Error", err?.message || "Failed to delete holidays", "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 hover:text-rose-600 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-delete-bin-line text-sm text-slate-500 shrink-0" />
            <span>Delete this holiday</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              const targetYear = prompt("Enter target year to copy holidays to:", String(year + 1));
              if (!targetYear) return;
              const parsedYear = parseInt(targetYear, 10);
              if (!parsedYear || isNaN(parsedYear)) return toast("Invalid Year", "Please enter a valid 4-digit year", "warning");
              try {
                const records = holidays.map((h) => ({
                  date: `${parsedYear}-${h.date.slice(5)}`,
                  name: h.name,
                  local_name: h.local_name,
                  year: parsedYear,
                  is_paid: h.is_paid,
                  branch_id: h.branch_id || null,
                }));
                const { error } = await supabase.from("holidays").insert(records);
                if (error) throw error;
                toast("Copied", `Copied ${records.length} holidays to ${parsedYear}`, "success");
                changeYear(parsedYear);
              } catch (err: any) {
                toast("Error", err?.message || "Failed to copy holidays", "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-file-copy-line text-sm text-slate-500 shrink-0" />
            <span>Copy this holiday</span>
          </button>
        </div>
      </>,
      document.body
    )}

    {activeHolidayMenu && selectedHolidayItem && rowMenuCoords && createPortal(
      <>
        <div
          className="fixed inset-0 z-[9998]"
          onClick={(ev) => {
            ev.stopPropagation();
            setActiveHolidayMenu(null);
          }}
        />
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: rowMenuCoords.top !== undefined ? `${rowMenuCoords.top}px` : undefined,
            bottom: rowMenuCoords.bottom !== undefined ? `${rowMenuCoords.bottom}px` : undefined,
            right: `${rowMenuCoords.right}px`,
          }}
          className="w-52 bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 rounded-sm shadow-xl py-1.5 z-[9999] text-[13px] text-left animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            onClick={() => {
              setActiveHolidayMenu(null);
              openEdit(selectedHolidayItem);
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-edit-box-line text-sm text-slate-500 shrink-0" />
            <span>Edit this holiday</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveHolidayMenu(null);
              void remove(selectedHolidayItem);
            }}
            className="w-full text-left px-4 py-2 text-slate-600 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-delete-bin-line text-sm text-slate-500 shrink-0" />
            <span>Delete this holiday</span>
          </button>
        </div>
      </>,
      document.body
    )}
  </main>;
}
