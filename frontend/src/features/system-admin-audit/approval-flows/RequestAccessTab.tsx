import { useEffect, useRef, useState } from "react";
import { useUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import type { SearchableSelectHandle } from "@/components/SearchableSelect";
import { confirmAction } from "@/shared/components/ui/confirmation";
import type { RenderHeaderAction } from "./settingsActions";
import { EmployeeSelect } from "./EmployeeSelect";
import { primaryClass, secondaryClass } from "./styles";

const path = "/approval-flows/request-access";
const modules = ["leave", "mission", "overtime", "time_request", "asset_purchase", "asset_repair"] as const;
const labels = { leave: "Leave", mission: "Mission", overtime: "Overtime", time_request: "Time Request", asset_purchase: "Asset Purchase", asset_repair: "Asset Repair" };
const roles = { viewer: "Record Viewers", cc: "HR Reviewers (CC)" };
type Role = keyof typeof roles;
type Module = typeof modules[number];
type Person = { id: string; name: string; code: string | null };
type Row = Person & { viewer: Module[]; cc: Module[]; legacyLeave: boolean };

export function RequestAccessTab({ renderHeaderAction }: Readonly<{ renderHeaderAction: RenderHeaderAction }>) {
  const picker = useRef<SearchableSelectHandle>(null);
  const ui = useUiText();
  const [role, setRole] = useState<Role>("viewer");
  const [rows, setRows] = useState<Row[]>();
  const [selected, setSelected] = useState<Person>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    setError("");
    api.get<Row[]>(path, { cache: "no-store", signal: AbortSignal.timeout(15000) })
      .then(result => { if (active) setRows(result); })
      .catch(() => { if (active) setError("Unable to load reviewers"); });
    return () => { active = false; };
  }, [reload]);

  async function change(row: Row, choices: readonly Module[], enabled: boolean) {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError("");
    try {
      if (role === "cc" && row.legacyLeave && choices.includes("leave") && !enabled) {
        const confirmed = await confirmAction(ui("Removing this Leave HR reviewer also removes their legacy leave management rights. Continue?"));
        if (!confirmed) return;
      }
      const result = await api.put<Row[]>(path, { employeeId: row.id, role, modules: choices, enabled },
        { signal: AbortSignal.timeout(15000) });
      setRows(result);
    } catch {
      setError("Could not confirm changes. Reload to check access.");
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  function toggle(row: Row, choices: readonly Module[], enabled: boolean) {
    change(row, choices, enabled).catch(() => setError("Unable to save changes"));
  }

  const visible = rows?.filter(row => row[role].length && row.id !== selected?.id) ?? [];
  if (selected) visible.unshift(rows?.find(row => row.id === selected.id) ??
    { ...selected, viewer: [], cc: [], legacyLeave: false });

  return <section className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-5">
    {renderHeaderAction(role === "viewer" ? ui("Add Viewer") : ui("Add HR Reviewer (CC)"), () => {
      picker.current?.open();
    }, saving || !rows || !!error)}
    <div className="flex flex-wrap gap-2">
      {(["viewer", "cc"] as const).map(key => (
        <button type="button" key={key} aria-pressed={role === key} disabled={saving}
          className={role === key ? primaryClass : secondaryClass} onClick={() => setRole(key)}>
          {ui(roles[key])}
        </button>
      ))}
    </div>
    <p className="text-sm text-muted-foreground">{role === "viewer"
      ? ui("View selected requests across all branches without receiving CC notifications.")
      : ui("View selected requests across all branches and receive CC notifications. Approval steps are configured separately.")}</p>
    <div className="flex flex-wrap items-center gap-3">
      <div className="w-full sm:w-80">
        <EmployeeSelect openRef={picker} target={selected?.id} onChange={(_id, person) => setSelected(person)} />
      </div>
      {selected && <button className={secondaryClass} type="button" onClick={() => setSelected(undefined)}>{ui("Clear")}</button>}
      <span role="status" className="text-xs text-muted-foreground sm:ml-auto">
        {saving ? ui("Saving...") : ui("Changes save automatically")}
      </span>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{ui(error)}{" "}
      <button type="button" className="underline" onClick={() => { setRows(undefined); setReload(n => n + 1); }}>{ui("Reload")}</button>
    </p>}
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full min-w-[860px] text-center text-sm">
        <thead className="bg-muted/60">
          <tr><th scope="col" className="px-4 py-3 text-left font-medium">{ui("Employee")}</th>
            {[...modules.map(module => labels[module]), "All"].map(label =>
              <th key={label} scope="col" className="px-3 py-3 font-medium">{ui(label)}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows && visible.map(row => <tr key={row.id} className={row.id === selected?.id ? "bg-primary/5" : ""}>
            <th scope="row" className="px-4 py-3 text-left font-medium">
              {row.name}
              {row.code && <span className="ml-2 text-xs font-normal text-muted-foreground">{row.code}</span>}
              {role === "cc" && row.legacyLeave && <span className="block text-xs font-normal text-muted-foreground">{ui("Legacy Leave HR reviewer")}</span>}
            </th>
            {([...modules, "all"] as const).map(module => {
              const all = module === "all";
              const checked = all ? row[role].length === modules.length : row[role].includes(module);
              const label = all ? "All" : labels[module];
              return <td key={module} className="px-3">
                <input type="checkbox" className="size-4 cursor-pointer accent-primary" checked={checked} disabled={saving || !!error}
                  aria-label={row.name + " · " + ui(label)}
                  onChange={() => toggle(row, all ? modules : [module], !checked)} />
              </td>;
            })}
          </tr>)}
          {(!rows || !visible.length) && <tr><td colSpan={modules.length + 2} className="p-6 text-muted-foreground">
            {rows ? ui("Select an employee to assign request types.") : ui("Loading...")}
          </td></tr>}
        </tbody>
      </table>
    </div>
  </section>;
}
