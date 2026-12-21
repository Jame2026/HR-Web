import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { type SubmitEvent, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import { useHolidays } from "@/features/leave-holidays/holidays/hooks/useHolidays";
import { usePermissions } from "@/features/auth";
import type { Holiday } from "@/features/leave-holidays/holidays/services/holidaysService";
import { invalidateHolidaysCache } from "@/features/leave-holidays/holidays/services/holidayQueryService";
import { HolidaySettingsView } from "./HolidaySettingsView";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Button } from "@/shared/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/shared/components/ui/dropdown-menu";

interface HolidaysViewProps { onBackToLeave?: () => void; }
interface HolidayForm { date: string; name: string; localName: string; paid: boolean; }
const formFor = (year: number): HolidayForm => ({ date: `${year}-01-01`, name: "", localName: "", paid: true });
const formatDateDMY = (date: string) => {
  const [year, month, day] = date.slice(0, 10).split("-");
  return year && month && day ? `${day}-${month}-${year}` : date;
};

export function HolidaysView({ onBackToLeave }: HolidaysViewProps) {
  const $ui = useAppUiText();
  const [year, setYear] = useState(new Date().getFullYear());
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(new URLSearchParams(window.location.search).get("view") === "settings");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [policyMenuOpen, setPolicyMenuOpen] = useState(false);
  const [policyCoords, setPolicyCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const policyButtonRef = useRef<HTMLButtonElement>(null);
  const [employeeCount, setEmployeeCount] = useState<number | string>("—");
  const [activeHolidayMenu, setActiveHolidayMenu] = useState<string | null>(null);
  const [rowMenuCoords, setRowMenuCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [selectedHolidayItem, setSelectedHolidayItem] = useState<Holiday | null>(null);
  const [form, setForm] = useState<HolidayForm>(() => formFor(year));
  const { holidays, loading, syncYear, loadHolidays, addHoliday, updateHoliday, removeHoliday } = useHolidays(null, year);
  const { can, isSuperAdmin } = usePermissions();
  const canManage = isSuperAdmin || can("leave-calendar");

  useEffect(() => {
    api.get<{ count: number }>("/holidays/employee-count")
      .then(({ count }) => { if (count > 0) setEmployeeCount(count); })
      .catch(() => {});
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
    const result = await syncYear(year);
    toast(result.success ? appUiText("Synced") : appUiText("Sync failed"), result.success ? appUiText("{{value0}} holidays loaded from the calendar API", { value0: (result.count) }) : result.error ?? appUiText("Unable to sync holidays"), result.success ? "success" : "error");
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

  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.date || !form.name.trim()) return toast(appUiText("Required"), appUiText("Date and name are required"), "warning");
    const payload = {
      date: form.date,
      name: form.name.trim(),
      local_name: form.localName.trim() || null,
      is_paid: form.paid,
      year: Number(form.date.slice(0, 4)) || year,
    };
    if (editingHoliday?.id) {
      const result = await updateHoliday(editingHoliday.id, payload);
      if (!result.success) return toast(appUiText("Error"), result.error ?? appUiText("Unable to update holiday"), "error");
      toast(appUiText("Saved"), appUiText("Holiday updated"), "success");
    } else {
      const result = await addHoliday(payload);
      if (!result.success) return toast(appUiText("Error"), result.error ?? appUiText("Unable to add holiday"), "error");
      toast(appUiText("Added"), appUiText("Holiday saved"), "success");
    }
    setForm(formFor(year));
    setEditingHoliday(null);
    setCreateOpen(false);
  };

  const remove = async (item: Holiday) => {
    if (!await confirmAction(appUiText("Remove {{value0}}?", { value0: (item.name) }))) return;
    const result = await removeHoliday(item.id ?? item.date, year);
    if (!result.success) toast(appUiText("Error"), result.error ?? appUiText("Unable to remove holiday"), "error");
  };

  if (settingsOpen) return <HolidaySettingsView onBack={() => setSettingsOpen(false)} />;

  return <main className="min-h-screen bg-muted p-3 sm:p-4 lg:p-5 text-foreground dark:bg-slate-950 dark:text-slate-100">
    <header className="mb-7 flex items-center justify-between">
      <h1 className="text-[28px] font-normal text-muted-foreground">{$ui("Holidays")}</h1>
      <div className="flex shrink-0 items-center gap-3">
        {canManage && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" className="h-11 w-11 gap-1.5 rounded-lg px-0 sm:h-10 sm:w-auto sm:px-4" aria-label={$ui("Add Holiday")}>
                <AppIcon className="ri-add-line size-4" />
                <span className="hidden sm:inline">{$ui("Add Holiday")}</span>
                <AppIcon className="hidden ri-arrow-down-s-line size-4 opacity-90 sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)] rounded-lg">
              <DropdownMenuItem onSelect={openCreate}>
                <AppIcon className="ri-add-circle-line size-4 text-muted-foreground" />
                {$ui("Create New Holiday")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void sync()}>
                <AppIcon className="ri-cloud-line size-4 text-muted-foreground" />
                {$ui("Sync Calendar API")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="outline" size="icon" aria-label={$ui("Holiday Settings")} className="h-11 w-11 rounded-lg">
              <AppIcon className="ri-more-line" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56 rounded-lg">
            <DropdownMenuItem onSelect={() => setSettingsOpen(true)}>
              <AppIcon className="ri-settings-3-line size-4 text-muted-foreground" />
              {$ui("Holiday Settings")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>

    <section className="rounded-md bg-card px-6 py-10 shadow-sm dark:bg-slate-900">
      <div className="mb-6 flex flex-wrap items-center gap-4 border-b border-border pb-6">
        <div className="flex overflow-hidden rounded border border-input">
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={$ui("Search...")} className="w-80 max-w-[65vw] px-4 py-2.5 text-sm outline-none dark:bg-slate-800" />
          <span className="bg-info px-4 py-2.5 text-white"><i className="ri-search-line" /></span>
        </div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <button type="button" onClick={() => changeYear(year - 1)} className="rounded border px-3 py-2 text-primary"><i className="ri-arrow-left-s-line" /></button>
          <strong>{year}</strong>
          <button type="button" onClick={() => changeYear(year + 1)} className="rounded border px-3 py-2 text-primary"><i className="ri-arrow-right-s-line" /></button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b-2 border-border text-base">
            <tr>
              <th className="p-3">{$ui("No.")}</th>
              <th className="p-3">{$ui("Holiday Policy Name")}</th>
              <th className="p-3">
                <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">{$ui("Holiday Year")}<span className="text-[11px] text-muted-foreground">▲▼</span>
                </span>
              </th>
              <th className="p-3">
                <span className="inline-flex items-center gap-1.5 cursor-pointer select-none">{$ui("Total Employee")}<span className="text-[11px] text-muted-foreground">▲▼</span>
                </span>
              </th>
              <th className="p-3">{$ui("Total Holiday Detail")}</th>
              <th className="p-3 text-right" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="p-8 text-center text-muted-foreground">{$ui("Loading holidays...")}</td></tr>
            ) : (
              <tr className="border-b border-border hover:bg-accent transition-colors">
                <td className="p-3">1</td>
                <td className="p-3 font-medium">{$ui("Public Holiday")}{" "}{year}</td>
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
                        ? "bg-primary text-white border border-primary"
                        : "bg-card text-primary border border-primary hover:bg-sky-50"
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
        <div className="mt-5 overflow-x-auto rounded border border-border">
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-muted text-foreground dark:bg-slate-800">
              <tr>
                <th className="p-3">{$ui("Date")}</th>
                <th className="p-3">{$ui("Holiday")}</th>
                <th className="p-3">{$ui("Local name")}</th>
                <th className="p-3">{$ui("Paid")}</th>
                {canManage && <th className="p-3 text-right" />}
              </tr>
            </thead>
            <tbody>
              {visible.length ? (
                visible.map((item) => {
                  const rowKey = item.id ?? item.date;
                  return (
                    <tr key={rowKey} className="border-t">
                      <td className="p-3 tabular-nums">{$ui(formatDateDMY(item.date))}</td>
                      <td className="p-3 font-medium">{item.name}</td>
                      <td className="p-3">{item.local_name ?? "-"}</td>
                      <td className="p-3">{item.is_paid ? $ui("Yes") : $ui("No")}</td>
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
                                ? "bg-primary text-white border border-primary"
                                : "bg-card text-primary border border-primary hover:bg-sky-50"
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
                  <td colSpan={5} className="p-6 text-center text-muted-foreground">{$ui("No holidays found.")}</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>

    {createOpen && (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30 p-4">
        <form onSubmit={(event) => void save(event)} className="w-full max-w-lg rounded bg-card shadow-2xl dark:bg-slate-900">
          <header className="border-b px-6 py-4">
            <h2 className="text-lg font-semibold text-info">
              {editingHoliday ? $ui("EDIT HOLIDAY") : $ui("CREATE NEW HOLIDAY")}
            </h2>
          </header>
          <div className="space-y-4 p-6">
            <label className="block text-sm">{$ui("Date")}<input required type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="block text-sm">{$ui("Holiday Name")}<input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="block text-sm">{$ui("Local Name")}<input value={form.localName} onChange={(event) => setForm({ ...form, localName: event.target.value })} className="mt-1 w-full rounded border p-2" />
            </label>
            <label className="flex gap-2 text-sm">
              <input type="checkbox" checked={form.paid} onChange={(event) => setForm({ ...form, paid: event.target.checked })} />{$ui("Paid holiday")}</label>
          </div>
          <footer className="flex justify-end gap-3 border-t px-6 py-4">
            <button className="rounded bg-info px-4 py-2 text-sm text-white">{$ui("Done")}</button>
            <button type="button" onClick={() => { setCreateOpen(false); setEditingHoliday(null); }} className="rounded border px-4 py-2 text-sm">{$ui("Cancel")}</button>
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
          className="w-52 bg-card border border-border rounded-sm shadow-xl py-1.5 z-[9999] text-[13px] text-left animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            onClick={() => {
              setPolicyMenuOpen(false);
              setDetailsOpen((prev) => !prev);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-eye-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("View this holiday")}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              const result = await syncYear(year);
              if (result.success) {
                toast(appUiText("Generated"), appUiText("Schedule generated for {{value0}} public holidays across all employees", { value0: (year) }), "success");
              } else {
                toast(appUiText("Error"), result.error ?? appUiText("Failed to generate schedule"), "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-rocket-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Generate Schedule")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPolicyMenuOpen(false);
              openCreate();
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Edit this holiday")}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              if (!await confirmAction(appUiText("Are you sure you want to delete/clear holidays for year {{value0}}?", { value0: (year) }))) return;
              try {
                await api.delete(`/holidays/year/${year}`);
                invalidateHolidaysCache();
                await loadHolidays(year);
                toast(appUiText("Deleted"), appUiText("Holidays for {{value0}} deleted", { value0: (year) }), "info");
              } catch (err: any) {
                toast(appUiText("Error"), err?.message || appUiText("Failed to delete holidays"), "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 hover:text-rose-600 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Delete this holiday")}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              setPolicyMenuOpen(false);
              const targetYear = prompt("Enter target year to copy holidays to:", String(year + 1));
              if (!targetYear) return;
              const parsedYear = parseInt(targetYear, 10);
              if (!parsedYear || isNaN(parsedYear)) return toast(appUiText("Invalid Year"), appUiText("Please enter a valid 4-digit year"), "warning");
              try {
                const { count } = await api.post<{ count: number }>("/holidays/copy-year", { fromYear: year, toYear: parsedYear });
                invalidateHolidaysCache();
                toast(appUiText("Copied"), appUiText("Copied {{value0}} holidays to {{value1}}", { value0: (count), value1: (parsedYear) }), "success");
                changeYear(parsedYear);
              } catch (err: any) {
                toast(appUiText("Error"), err?.message || appUiText("Failed to copy holidays"), "error");
              }
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-file-copy-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Copy this holiday")}</span>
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
          className="w-52 bg-card border border-border rounded-sm shadow-xl py-1.5 z-[9999] text-[13px] text-left animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            onClick={() => {
              setActiveHolidayMenu(null);
              openEdit(selectedHolidayItem);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Edit this holiday")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveHolidayMenu(null);
              void remove(selectedHolidayItem);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Delete this holiday")}</span>
          </button>
        </div>
      </>,
      document.body
    )}
  </main>;
}
