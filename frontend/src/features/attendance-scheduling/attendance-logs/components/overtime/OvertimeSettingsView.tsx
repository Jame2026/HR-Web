import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { uiText as appUiText } from "@/i18n/ui-text";
import { useEffect, useState } from "react";
import { useOvertimeTypes } from "../../hooks/useOvertimeTypes";
import { Button } from "@/shared/components/ui/button";
import { AppIcon } from "@/shared/components/ui/app-icon";
import { Skeleton } from "@/shared/components/ui/skeleton";
import { saveAttendanceSetting } from "../../services/attendanceSettingsService";
import { toast } from "@/components/Toast";
import { OvertimeTypeForm, type OvertimeTypeEntry } from "./OvertimeTypeForm";
import { OvertimeTypeRow } from "./OvertimeTypeRow";

interface SettingsProps {
  onBack: () => void;
  canManage: boolean;
}

const EMPTY_TYPE: OvertimeTypeEntry = { code: "", name: "", rate: 1.5, remark: "" };

export function OvertimeSettingsView({ onBack, canManage }: Readonly<SettingsProps>) {
  const ui = useAppUiText();
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !saving) onBack();
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [onBack, saving]);

  return (
    <div className="w-full space-y-5 p-3 pb-12 font-sans sm:p-4 lg:p-5">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <h1 className="text-xl font-normal tracking-tight text-foreground sm:text-2xl">{ui("Overtime Setting")}</h1>
        <Button type="button" variant="outline" onClick={onBack} disabled={saving}>
          <AppIcon className="ri-arrow-left-line size-4" />{ui("Back")}
        </Button>
      </div>
      <h2 className="border-b border-border pb-2.5 pt-0.5 text-sm font-bold text-foreground sm:text-base">
        {ui("Overtime Type")}
      </h2>
      <OvertimeTypes key={attempt} canManage={canManage} onBack={onBack} saving={saving}
        setSaving={setSaving} retry={() => setAttempt(value => value + 1)} />
    </div>
  );
}

function OvertimeTypes({ onBack, canManage, saving, setSaving, retry }: Readonly<SettingsProps & {
  saving: boolean;
  setSaving: (value: boolean) => void;
  retry: () => void;
}>) {
  const ui = useAppUiText();
  const { types, setTypes, failed } = useOvertimeTypes();
  const [search, setSearch] = useState("");
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [form, setForm] = useState<OvertimeTypeEntry>(EMPTY_TYPE);

  if (failed) return (
    <div role="alert" className="flex items-center gap-3 text-sm">
      {ui("An unexpected error occurred.")}
      <Button type="button" variant="outline" onClick={retry}>{ui("Retry")}</Button>
    </div>
  );
  if (!types) return (
    <div>
      <output className="sr-only">{ui("Loading...")}</output>
      <div aria-hidden="true" className="space-y-4">
        <Skeleton className="h-10 w-full rounded-xl sm:w-72" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );

  const handleAdd = () => {
    setForm(EMPTY_TYPE);
    setEditIndex(-1);
  };

  const handleEdit = (i: number) => {
    setForm({ ...types[i] });
    setEditIndex(i);
  };

  const handleCancelForm = () => {
    setEditIndex(null);
    setForm(EMPTY_TYPE);
  };

  const handleSaveEntry = () => {
    if (!form.code.trim() || !form.name.trim()) {
      toast(appUiText("Error"), appUiText("Code and Name are required"), "error");
      return;
    }
    if (types.some((type, index) => index !== editIndex &&
      (type.code === form.code.trim() || type.name === form.name.trim()))) {
      toast(appUiText("Error"), appUiText("Already exists"), "error");
      return;
    }
    const entry = { ...form, code: form.code.trim(), name: form.name.trim() };
    if (editIndex === -1) {
      setTypes((prev) => [...prev, entry]);
    } else if (editIndex !== null) {
      setTypes((prev) => prev.map((t, i) => (i === editIndex ? entry : t)));
    }
    setSearch("");
    handleCancelForm();
  };

  const handleDelete = (i: number) => {
    setTypes((prev) => prev.filter((_, idx) => idx !== i));
  };

  const handleSaveAll = () => {
    if (!canManage || saving || !types.length || editIndex !== null) return;
    setSaving(true);
    saveAttendanceSetting("overtime_types", types).then(() => {
      toast(appUiText("Success"), appUiText("Overtime types saved successfully"), "success");
      onBack();
    }).catch(err => {
      toast(appUiText("Error"), err.message || appUiText("Failed to save"), "error");
    }).finally(() => setSaving(false));
  };

  const query = search.trim().toLowerCase();
  const visible = types.map((item, index) => ({ item, index })).filter(({ item }) =>
    [item.code, item.name, item.remark].some(value => value.toLowerCase().includes(query))
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground" />
          <input type="search" aria-label={ui("Search")} placeholder={ui("Search")} value={search}
            onChange={event => setSearch(event.target.value)}
            className="w-full rounded-xl border border-input bg-card py-2 pl-8 pr-3 text-xs shadow-2xs focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10" />
        </div>
        {canManage && editIndex === null && (
          <Button type="button" onClick={handleAdd} disabled={saving}>
            <AppIcon className="ri-add-line size-4" />{ui("Add Type")}
          </Button>
        )}
      </div>
      {canManage && editIndex !== null && (
        <div className="overflow-hidden rounded-xl border border-border">
          <OvertimeTypeForm isNew={editIndex === -1} form={form} setForm={setForm}
            onSave={handleSaveEntry} onCancel={handleCancelForm} />
        </div>
      )}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="border-b bg-muted text-foreground">
            <tr>
              <th className="w-12 px-4 py-3 text-center">{ui("No.")}</th>
              <th className="px-4 py-3">{ui("Overtime Type Code")}</th>
              <th className="px-4 py-3">{ui("Overtime Type Name")}</th>
              <th className="px-4 py-3 text-center">{ui("Rate")}</th>
              <th className="px-4 py-3">{ui("Remark")}</th>
              {canManage && <th className="w-24 px-4 py-3 text-center">{ui("Actions")}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {visible.map(({ item, index }, position) => (
              <OvertimeTypeRow key={item.code} item={item} number={position + 1} canManage={canManage}
                disabled={saving || editIndex !== null} onEdit={() => handleEdit(index)} onDelete={() => handleDelete(index)} />
            ))}
          </tbody>
        </table>
        {!visible.length && <p className="p-8 text-center text-sm text-muted-foreground">
          {ui(types.length ? "No records found" : "No overtime types defined. Click \"Add Type\" to create one.")}
        </p>}
      </div>
      {canManage && editIndex === null && (
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onBack}>{ui("Cancel")}</Button>
          <Button type="button" onClick={handleSaveAll} disabled={saving || !types.length}>
            {ui(saving ? "Saving..." : "Done")}
          </Button>
        </div>
      )}
    </div>
  );
}
