import { confirmAction } from '@/shared/components/ui/confirmation';
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { type SubmitEvent, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "@/components/Toast";
import { api } from "@/shared/lib/apiClient";
import type { HolidayTypeItem } from "@/features/leave-holidays/holidays/services/holidayTypes";

const defaults: Array<Omit<HolidayTypeItem, "id" | "created_at">> = [
  { code: "NYD", name: "New Year's Day", remark: "Gregorian New Year", is_default: true },
  { code: "KNY", name: "Khmer New Year", remark: "Cambodian New Year", is_default: true },
  { code: "IWD", name: "International Women's Day", is_default: true },
  { code: "PCH", name: "Pchum Ben", is_default: true },
];
type TypeForm = { code: string; name: string; remark: string };
const blank: TypeForm = { code: "", name: "", remark: "" };

export function HolidaySettingsView({ onBack }: Readonly<{ onBack: () => void }>) {
  const $ui = useAppUiText();
  const [types, setTypes] = useState<HolidayTypeItem[]>([]);
  const [form, setForm] = useState<TypeForm>(blank);
  const [editing, setEditing] = useState<HolidayTypeItem | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [menuCoords, setMenuCoords] = useState<{ top?: number; bottom?: number; right: number } | null>(null);
  const [selectedType, setSelectedType] = useState<HolidayTypeItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<HolidayTypeItem[]>("/holidays/types");
      setTypes(data.length ? data : defaults.map((value, index) => ({ ...value, id: `default-${index}` })));
    } catch (error) {
      setTypes([]);
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Unable to load holiday types"), "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const handleClickOutside = () => setActiveMenuId(null);
    const handleScrollOrResize = () => setActiveMenuId(null);
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  const closeForm = () => { setEditing(null); setForm(blank); setFormOpen(false); };
  const openForm = (item?: HolidayTypeItem) => {
    setEditing(item ?? null);
    setForm(item ? { code: item.code, name: item.name, remark: item.remark ?? "" } : blank);
    setFormOpen(true);
  };
  const save = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return toast(appUiText("Required"), appUiText("Code and name are required"), "warning");
    setSaving(true);
    const payload = { code: form.code.trim().toUpperCase(), name: form.name.trim(), remark: form.remark.trim() || null };
    try {
      if (editing?.id && !editing.id.startsWith("default-")) await api.put(`/holidays/types/${editing.id}`, payload);
      else await api.post("/holidays/types", payload);
      toast(appUiText("Saved"), appUiText("Holiday type saved"), "success"); closeForm(); await load();
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Unable to save holiday type"), "error");
    } finally { setSaving(false); }
  };
  const remove = async (item: HolidayTypeItem) => {
    if (!item.id || item.id.startsWith("default-") || !await confirmAction(appUiText("Delete {{value0}}?", { value0: (item.code) }))) return;
    try { await api.delete(`/holidays/types/${item.id}`); await load(); }
    catch (error) { toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Unable to delete holiday type"), "error"); }
  };
  const sync = async () => {
    setSaving(true);
    try {
      await api.post("/holidays/types/defaults");
      toast(appUiText("Synced"), appUiText("Default holiday types synchronized"), "success"); await load();
    } catch (error) {
      toast(appUiText("Error"), error instanceof Error ? error.message : appUiText("Unable to sync holiday types"), "error");
    } finally { setSaving(false); }
  };
  return <main className="min-h-screen bg-[#F8F9FB] p-3 sm:p-4 lg:p-5 dark:bg-slate-950">
    <header className="mb-6 flex justify-between"><h1 className="text-2xl text-[#5A6A85]">{$ui("Holiday Settings")}</h1><button type="button" onClick={onBack} className="rounded bg-slate-200 px-3 py-2 text-xs">{$ui("Back")}</button></header>
    <section className="rounded-xl border bg-white p-5 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-4">
        <h2 className="font-semibold text-[#1668A1]">{$ui("HOLIDAY TYPE INFO")}</h2>
        <div className="flex gap-2">
          <button type="button" disabled={saving} onClick={() => void sync()} className="rounded border border-[#1668A1] px-3 py-2 text-xs text-[#1668A1]">{$ui("Sync Default Holiday Type")}</button>
          <button type="button" onClick={() => openForm()} className="rounded border border-[#1668A1] px-3 py-2 text-xs text-[#1668A1]">{$ui("Add More Holiday Types")}</button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-2">{$ui("Code")}</th>
              <th className="p-2">{$ui("Name")}</th>
              <th className="p-2">{$ui("Remark")}</th>
              <th className="p-2 text-right" />
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={4} className="p-5 text-center">{$ui("Loading...")}</td></tr> : types.map((item) => {
              const rowKey = item.id ?? item.code;
              return (
                <tr key={rowKey} className="border-b">
                  <td className="p-2 font-medium">{item.code}</td>
                  <td className="p-2">{item.name}</td>
                  <td className="p-2 text-muted-foreground">{item.remark ?? "-"}</td>
                  <td className="p-2 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const target = e.currentTarget;
                        const rect = target.getBoundingClientRect();
                        const spaceBelow = window.innerHeight - rect.bottom;
                        const right = window.innerWidth - rect.right;
                        if (spaceBelow < 160 && rect.top > 140) {
                          setMenuCoords({ bottom: window.innerHeight - rect.top + 4, right: Math.max(12, right) });
                        } else {
                          setMenuCoords({ top: rect.bottom + 4, right: Math.max(12, right) });
                        }
                        setSelectedType(item);
                        setActiveMenuId(activeMenuId === rowKey ? null : rowKey);
                      }}
                      className={`h-6 w-11 rounded-[3px] inline-flex items-center justify-center gap-1 cursor-pointer transition-colors shadow-2xs ${
                        activeMenuId === rowKey
                          ? "bg-[#2990ea] text-white border border-[#2990ea]"
                          : "bg-white text-[#2990ea] border border-[#2990ea] hover:bg-sky-50"
                      }`}
                    >
                      <i className="ri-settings-3-fill text-xs" />
                      <i className="ri-arrow-down-s-line text-[11px]" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>

    {activeMenuId && selectedType && menuCoords && createPortal(
      <>
        <button
          type="button"
          aria-label={$ui("Close menu")}
          tabIndex={-1}
          className="fixed inset-0 z-[9998] cursor-default"
          onClick={() => setActiveMenuId(null)}
        />
        <div
          style={{
            position: "fixed",
            top: menuCoords.top !== undefined ? `${menuCoords.top}px` : undefined,
            bottom: menuCoords.bottom !== undefined ? `${menuCoords.bottom}px` : undefined,
            right: `${menuCoords.right}px`,
          }}
          className="w-56 bg-white border border-border rounded-sm shadow-xl py-1.5 z-[9999] text-[13px] text-left animate-in fade-in zoom-in-95 duration-100"
        >
          <button
            type="button"
            onClick={() => {
              setActiveMenuId(null);
              openForm(selectedType);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-edit-box-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Edit this holiday type")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveMenuId(null);
              void remove(selectedType);
            }}
            className="w-full text-left px-4 py-2 text-foreground hover:bg-accent dark:text-slate-200 dark:hover:bg-slate-700/50 flex items-center gap-2.5 cursor-pointer font-normal leading-snug transition-colors"
          >
            <i className="ri-delete-bin-line text-sm text-muted-foreground shrink-0" />
            <span>{$ui("Delete this holiday type")}</span>
          </button>
        </div>
      </>,
      document.body
    )}

    {formOpen && <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/25 px-4 pt-6 sm:items-center"><form onSubmit={(event) => void save(event)} className="w-full max-w-3xl overflow-hidden rounded-sm bg-white shadow-2xl dark:bg-slate-900"><header className="border-b px-5 py-5"><h2 className="text-lg font-semibold text-[#3d98dd]">{$ui("HOLIDAY TYPE")}</h2></header><div className="space-y-5 px-5 py-6 sm:px-10">{([["code", "Holiday Type Code"], ["name", "Holiday Type Name"]] as const).map(([field, label]) => <label key={field} className="grid gap-2 text-sm sm:grid-cols-[190px_1fr] sm:items-center"><span className="text-right text-foreground">{$ui(label)} <b className="text-red-500">*</b></span><input required value={form[field]} placeholder={$ui(label)} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="w-full rounded border border-input px-4 py-2.5 text-base outline-none focus:border-[#3d98dd]" /></label>)}<label className="grid gap-2 text-sm sm:grid-cols-[190px_1fr] sm:items-start"><span className="pt-2 text-right text-foreground">{$ui("Remark")}</span><textarea rows={5} value={form.remark} placeholder={$ui("Remark")} onChange={(event) => setForm({ ...form, remark: event.target.value })} className="w-full resize-y rounded border border-input px-4 py-2.5 text-base outline-none focus:border-[#3d98dd]" /></label></div><footer className="flex justify-end gap-3 border-t px-5 py-5"><button type="submit" disabled={saving} className="rounded bg-[#3d98dd] px-5 py-2 text-sm font-medium text-white">{saving ? $ui("Saving...") : $ui("Done")}</button><button type="button" onClick={closeForm} className="rounded border border-input px-5 py-2 text-sm text-foreground">{$ui("Cancel")}</button></footer></form></div>}
  </main>;
}
