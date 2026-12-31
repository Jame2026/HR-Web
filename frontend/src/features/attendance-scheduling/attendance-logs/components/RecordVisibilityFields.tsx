import { columnNames, filterFields, requestColumns, type RequestModule, type ControlName } from "./recordAppearance";
import { useUiText } from "@/hooks/useUiText";
import type { Preferences } from "./attendanceStatusPreferences";
import { filterCategories, scheduleActions } from "./recordVisibility";

interface GroupProps<T extends string> {
  title: string;
  items: readonly { id: T; label: string }[];
  hidden?: readonly T[];
  change: (hidden: T[]) => void;
}

function VisibilityGroup<T extends string>({ title, items, hidden = [], change }: Readonly<GroupProps<T>>) {
  const ui = useUiText();
  return (
    <fieldset className="min-w-0 rounded-xl border border-border px-4 pb-3">
      <legend className="px-1 text-sm font-semibold">{ui(title)}</legend>
      <div className="my-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span aria-live="polite" className="text-muted-foreground">
          {ui("{{shown}} shown, {{hidden}} hidden", { shown: items.length - hidden.length, hidden: hidden.length })}
        </span>
        <div className="flex gap-3 font-medium text-primary">
          <button type="button" onClick={() => change([])}>{ui("Show all")}</button>
          <button type="button" onClick={() => change(items.map(item => item.id))}>{ui("Hide all")}</button>
        </div>
      </div>
      <div className="grid gap-1 sm:grid-cols-2">
        {items.map(({ id, label }) => (
          <label key={id} className="flex cursor-pointer items-center gap-2 rounded-lg p-2 text-sm hover:bg-muted">
            <input type="checkbox" className="size-4 accent-primary" checked={!hidden.includes(id)}
              onChange={event => change(event.target.checked ? hidden.filter(key => key !== id) : [...hidden, id])} />
            {ui(label)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function RecordVisibilityFields({ draft, change, module }: Readonly<{
  module?: RequestModule;
  draft: Preferences;
  change: (value: Preferences) => void;
}>) {
  const controls = filterFields[module ?? "attendance"].map(field => field.name)
    .filter(name => name !== "Filters" && name !== "Time Sheet" && name !== "Roster");
  const items = <T extends ControlName>(names: readonly T[]) => names.map(id => ({ id, label: id }));
  if (module) {
    return (
      <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-2">
        <VisibilityGroup title="Columns" items={items(requestColumns[module].filter(name => name !== "Employee" && name !== "Title" && name !== "Shift Name"))}
          hidden={draft.hiddenColumns} change={hiddenColumns => change({ ...draft, hiddenColumns })} />
        {controls.length > 0 && (
          <VisibilityGroup title="Filters" items={items(controls)} hidden={draft.hiddenControls}
            change={hiddenControls => change({ ...draft, hiddenControls })} />
        )}
        {filterFields[module].some(field => field.name === "Filters") && (
          <VisibilityGroup title="Employee Filters" items={filterCategories} hidden={draft.hiddenFilters}
            change={hiddenFilters => change({ ...draft, hiddenFilters })} />
        )}
        {module === "attendance-schedule" && (
          <VisibilityGroup title="Schedule actions" items={scheduleActions.map(id => ({ id, label: id }))} hidden={draft.hiddenActions}
            change={hiddenActions => change({ ...draft, hiddenActions })} />
        )}
      </div>
    );
  }
  return (
    <div className="grid gap-4 p-4 sm:p-6 lg:grid-cols-2">
      {/* Employee stays visible: a row without a name cannot be read. */}
      <VisibilityGroup title="Columns" items={items(columnNames.filter(name => name !== "Employee"))}
        hidden={draft.hiddenColumns} change={hiddenColumns => change({ ...draft, hiddenColumns })} />
      <VisibilityGroup title="Filters" items={items(controls)} hidden={draft.hiddenControls}
        change={hiddenControls => change({ ...draft, hiddenControls })} />
      <VisibilityGroup title="Employee Filters" items={filterCategories} hidden={draft.hiddenFilters}
        change={hiddenFilters => change({ ...draft, hiddenFilters })} />
      <VisibilityGroup title="Schedule actions" items={scheduleActions.map(id => ({ id, label: id }))} hidden={draft.hiddenActions}
        change={hiddenActions => change({ ...draft, hiddenActions })} />
    </div>
  );
}
