import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import type { HolidayTypeItem } from "@/services/holidays/holidayTypes";

const defaults: Array<Omit<HolidayTypeItem, "id" | "created_at">> = [
  { code: "NYD", name: "New Year's Day", remark: "Gregorian New Year", is_default: true },
  { code: "KNY", name: "Khmer New Year", remark: "Cambodian New Year", is_default: true },
  { code: "IWD", name: "International Women's Day", is_default: true },
  { code: "PCH", name: "Pchum Ben", is_default: true },
];
type TypeForm = { code: string; name: string; remark: string };
const blank: TypeForm = { code: "", name: "", remark: "" };

export function HolidaySettingsView({ onBack }: { onBack: () => void }) {
  const [types, setTypes] = useState<HolidayTypeItem[]>([]);
  const [form, setForm] = useState<TypeForm>(blank);
  const [editing, setEditing] = useState<HolidayTypeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.from("holiday_types").select("*").is("deleted_at", null).order("created_at");
    setTypes(error || !data?.length ? defaults.map((value, index) => ({ ...value, id: `default-${index}` })) : data as HolidayTypeItem[]);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const reset = () => { setEditing(null); setForm(blank); };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.code.trim() || !form.name.trim()) return toast("Required", "Code and name are required", "warning");
    setSaving(true);
    const payload = { code: form.code.trim().toUpperCase(), name: form.name.trim(), remark: form.remark.trim() || null, updated_at: new Date().toISOString() };
    const query = editing?.id && !editing.id.startsWith("default-") ? supabase.from("holiday_types").update(payload).eq("id", editing.id) : supabase.from("holiday_types").insert({ ...payload, is_default: false });
    const { error } = await query;
    setSaving(false);
    if (error) return toast("Error", error.message, "error");
    toast("Saved", "Holiday type saved", "success"); reset(); await load();
  };
  const remove = async (item: HolidayTypeItem) => {
    if (!item.id || item.id.startsWith("default-") || !confirm(`Delete ${item.code}?`)) return;
    const { error } = await supabase.from("holiday_types").update({ deleted_at: new Date().toISOString() }).eq("id", item.id);
    if (error) return toast("Error", error.message, "error");
    await load();
  };
  const sync = async () => {
    setSaving(true); const { error } = await supabase.from("holiday_types").upsert(defaults, { onConflict: "code" }); setSaving(false);
    if (error) return toast("Error", error.message, "error");
    toast("Synced", "Default holiday types synchronized", "success"); await load();
  };
  return <main className="min-h-screen bg-[#F8F9FB] p-4 dark:bg-slate-950 sm:p-8">
    <header className="mb-6 flex justify-between"><h1 className="text-2xl text-[#5A6A85]">Holiday Settings</h1><button type="button" onClick={onBack} className="rounded bg-slate-200 px-3 py-2 text-xs">Back</button></header>
    <section className="grid gap-6 lg:grid-cols-[1fr_340px]"><div className="rounded-xl border bg-white p-5 dark:bg-slate-900"><div className="mb-4 flex justify-between"><h2 className="font-semibold text-[#1668A1]">HOLIDAY TYPE INFO</h2><button type="button" disabled={saving} onClick={() => void sync()} className="rounded border border-[#1668A1] px-3 py-2 text-xs text-[#1668A1]">Sync defaults</button></div><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="p-2">Code</th><th className="p-2">Name</th><th className="p-2">Remark</th><th /></tr></thead><tbody>{loading ? <tr><td colSpan={4} className="p-5 text-center">Loading…</td></tr> : types.map((item) => <tr key={item.id ?? item.code} className="border-b"><td className="p-2 font-medium">{item.code}</td><td className="p-2">{item.name}</td><td className="p-2 text-slate-500">{item.remark ?? "—"}</td><td className="p-2 text-right"><button type="button" onClick={() => { setEditing(item); setForm({ code: item.code, name: item.name, remark: item.remark ?? "" }); }} className="mr-2 text-sky-700">Edit</button><button type="button" onClick={() => void remove(item)} className="text-rose-600">Delete</button></td></tr>)}</tbody></table></div></div>
      <form onSubmit={(event) => void save(event)} className="h-fit rounded-xl border bg-white p-5 dark:bg-slate-900"><h2 className="mb-4 font-semibold">{editing ? "Edit holiday type" : "Add holiday type"}</h2>{(["code", "name", "remark"] as const).map((field) => <label key={field} className="mb-3 block text-xs capitalize">{field}<input required={field !== "remark"} value={form[field]} onChange={(event) => setForm({ ...form, [field]: event.target.value })} className="mt-1 w-full rounded border p-2 text-sm" /></label>)}<div className="flex gap-2"><button disabled={saving} className="rounded bg-[#1668A1] px-3 py-2 text-xs text-white">{saving ? "Saving…" : "Save"}</button><button type="button" onClick={reset} className="rounded border px-3 py-2 text-xs">Clear</button></div></form></section>
  </main>;
}
