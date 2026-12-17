import { useState } from "react";
import { SearchableSelect } from "@/components/SearchableSelect";
import { useUiText } from "@/hooks/useUiText";
import { approvalApi } from "./api";
import type { SaveAction } from "./settingsActions";
import { moduleCardClass, primaryClass, secondaryClass } from "./styles";
import type { ApprovalModuleEntry, ApprovalSettings } from "./types";

const inputClass = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm";

type Props = {
  /** The module being renamed; undefined for Create Module. */
  editedModule?: ApprovalModuleEntry;
  /** Modules that are not connected yet, offered by Create Module. */
  available: ApprovalSettings["moduleChoices"];
  moduleChoices: ApprovalSettings["moduleChoices"];
  busy: boolean;
  mutate: SaveAction;
  close: () => void;
};

/** Create Module (pick one or more modules and name them) or Edit Module (rename one). */
export function ApprovalModuleForm({ editedModule, available, moduleChoices, busy, mutate, close }: Props) {
  const $ui = useUiText();
  const [name, setName] = useState(editedModule?.name ?? "");
  const [names, setNames] = useState<Record<string, string>>({});
  const selected = available.filter(choice => names[choice.code] !== undefined);
  const allSelected = available.length > 0 && selected.length === available.length;
  const requested = selected.map(({ code }) => ({ code, name: names[code].trim() }));
  const canSave = !busy && (editedModule ? !!name.trim() : requested.length > 0 && requested.every(module => module.name));

  /** The module's standard name, plus its saved name when it was renamed before. */
  const nameOptions = (code: string) => {
    const standard = moduleChoices.find(choice => choice.code === code)?.name;
    const saved = editedModule?.name;
    return [
      ...(standard ? [{ value: standard, label: $ui(standard), sublabel: code, badge: $ui("Default") }] : []),
      ...(saved && saved !== standard ? [{ value: saved, label: $ui(saved), sublabel: code, badge: $ui("Current") }] : []),
    ];
  };

  /** Saves the rename, or connects the selected modules (one request for one, a batch for several). */
  async function submit() {
    if (!canSave) return;
    const saved = await mutate(
      () => editedModule
        ? approvalApi.updateModule(editedModule.code, name.trim())
        : requested.length === 1
          ? approvalApi.createModule(requested[0].code, requested[0].name)
          : approvalApi.createModules(requested),
      $ui(requested.length > 1 ? "Approval modules saved" : "Approval module saved"),
    );
    if (saved) close();
  }

  return (
    <form className="space-y-4 rounded-xl border border-border bg-card p-5" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <h2 className="font-semibold">{$ui(editedModule ? "Edit Module" : "Create Module")}</h2>
      {editedModule ? <>
        <label className="block space-y-1 text-sm">
          <span>{$ui("Module Name")}</span>
          <SearchableSelect
            value={name}
            disabled={busy}
            required
            buttonClassName="h-10"
            placeholder={$ui("Select module name")}
            options={nameOptions(editedModule.code)}
            onChange={value => value && setName(value)}
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span>{$ui("Module Code")}</span>
          <input className={inputClass} readOnly disabled={busy} value={editedModule.code} />
        </label>
      </> : (
        <fieldset disabled={busy} className="min-w-0 space-y-3">
          <legend className="text-sm font-medium">{$ui("Modules")}</legend>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {$ui(selected.some(module => module.needsDatabaseUpdate)
                ? "Some selected modules require a database update before you can assign a flow."
                : "Selected modules connect when saved.")}
            </p>
            <button type="button" className="rounded-md px-2 py-1 text-xs font-semibold text-primary hover:bg-accent"
              onClick={() => setNames(allSelected ? {} : Object.fromEntries(available.map(({ code, name }) => [code, names[code] ?? name])))}>
              {$ui(allSelected ? "Clear selection" : "Select all")}
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {available.map(({ code, name }) => (
              <label key={code} className={moduleCardClass}>
                <input type="checkbox" className="size-4 shrink-0 accent-primary" checked={names[code] !== undefined}
                  onChange={event => {
                    if (event.target.checked) setNames(current => ({ ...current, [code]: name }));
                    else setNames(({ [code]: _, ...remaining }) => remaining);
                  }} />
                {$ui(name)}
              </label>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {selected.map(({ code, name }) => (
              <label key={code} className="block space-y-1 text-sm">
                <span>{$ui(name)} · {$ui("Module Name")}</span>
                <input className={inputClass} required maxLength={120} value={names[code]}
                  onChange={event => setNames(current => ({ ...current, [code]: event.target.value }))} />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="flex gap-2">
        <button type="submit" className={primaryClass} disabled={!canSave}>{$ui("Save")}</button>
        <button type="button" className={secondaryClass} disabled={busy} onClick={close}>{$ui("Cancel")}</button>
      </div>
    </form>
  );
}
