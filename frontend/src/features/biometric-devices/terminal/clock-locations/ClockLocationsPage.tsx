import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useUiText as useAppUiText } from "@/hooks/useUiText";
import { api } from "@/shared/lib/apiClient";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { StatusStyleMenuItem } from "@/features/attendance-scheduling/attendance-logs/components/StatusStyleProvider";
import {
  CLOCK_IN_TYPES, hasPosition, STATUS_LABELS, type ClockLocationData, type ClockLocationItem,
} from "./model";
import { ViewGpsDialog } from "./ViewGpsDialog";
import { LocationFormDialog } from "./LocationFormDialog";

const control = "h-11 rounded-lg border border-border bg-card px-3 text-sm";
const button = "h-11 rounded-lg border border-border px-4 text-sm font-semibold";

function useClockLocations() {
  const [state, setState] = useState<{ data?: ClockLocationData; failed: boolean; loading: boolean }>({ failed: false, loading: true });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setState((previous) => ({ ...previous, failed: false, loading: true }));
    api.get<ClockLocationData>("/attendance/terminal/clock-locations")
      .then((data) => { if (current) setState({ data, failed: false, loading: false }); })
      .catch(() => { if (current) setState({ failed: true, loading: false }); });
    return () => { current = false; };
  }, [attempt]);
  return { ...state, reload: useCallback(() => setAttempt((value) => value + 1), []) };
}

type Dialog = { kind: "view"; id: string } | { kind: "form"; id: string | null; branchId: string } | null;

export function ClockLocationsPage() {
  const $ui = useAppUiText();
  const { data, failed, loading, reload } = useClockLocations();
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<Dialog>(null);
  const search = params.get("search") ?? "";
  const bu = params.get("bu") ?? "";
  const type = params.get("type") ?? "";
  const status = params.get("status") ?? "";
  const filtered = Boolean(search || bu || type || status);

  function setFilter(key: string, value: string) {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace: key === "search" });
  }

  const locations = data?.locations ?? [];
  const needle = search.trim().toLowerCase();
  const shown = locations.filter((location) =>
    (!needle || [location.name, location.address, location.city].some((value) => value?.toLowerCase().includes(needle)))
    && (!bu || location.branch_id === bu)
    && (!type || (location.clock_in_type ?? "not-set") === type)
    && (!status || location.status_label === status));
  const branchName = (id: string) => data?.branches.find((branch) => branch.id === id)?.name ?? "";
  const offline = locations.filter((location) => location.status_label === "offline");
  const canManage = Boolean(data?.canManage);

  const edit = (location: ClockLocationItem) => setDialog({ kind: "form", id: location.id, branchId: location.branch_id });
  const details = (location: ClockLocationItem) => {
    if (hasPosition(location)) setDialog({ kind: "view", id: location.id });
    else if (canManage) edit(location);
  };
  const lastSeen = (value: string | null) => (value
    ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Phnom_Penh", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
    : $ui("Not available"));
  const sync = (location: ClockLocationItem) => {
    if (location.clock_in_type === "phone") return $ui("Uses their phone");
    if (location.status_label === "offline") return `${$ui("Offline since")} ${lastSeen(location.last_seen)}`;
    return `${$ui("Last sync")}: ${lastSeen(location.last_seen)}`;
  };

  const card = (location: ClockLocationItem) => {
    const [label, tone] = STATUS_LABELS[location.status_label];
    const clockIn = CLOCK_IN_TYPES.find(([key]) => key === location.clock_in_type);
    const address = [location.address, location.city].filter(Boolean).join(", ");
    return (
      <article key={location.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <i className={`${clockIn?.[2] ?? "ri-question-line"} text-2xl`} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="break-words font-semibold">{location.name}</h3>
            <p className="text-sm text-muted-foreground">
              {[clockIn ? $ui(clockIn[1]) : $ui("Not set"), location.site_type && $ui(location.site_type)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${tone}`}>{$ui(label)}</span>
        </div>
        <p className="text-sm">{address || $ui("Not available")}</p>
        <p className="mt-auto text-sm text-muted-foreground">
          {location.employees.length} {$ui("employees")} · {sync(location)}
        </p>
        <div className="flex gap-2">
          {hasPosition(location) && (
            <button type="button" className={`${button} flex-1 border-primary text-primary`} onClick={() => setDialog({ kind: "view", id: location.id })}>{$ui("View GPS")}</button>
          )}
          {!hasPosition(location) && canManage && (
            <button type="button" className={`${button} flex-1`} onClick={() => edit(location)}>{$ui("Set GPS")}</button>
          )}
          {canManage && <button type="button" className={button} onClick={() => edit(location)}>{$ui("Edit")}</button>}
        </div>
      </article>
    );
  };

  // Groups without a match are hidden while filtering; otherwise every BU is listed so it can be added to.
  const groups = (data?.branches ?? [])
    .map((branch) => ({ ...branch, locations: shown.filter((location) => location.branch_id === branch.id) }))
    .filter((group) => (filtered ? group.locations.length : true));

  const selected = dialog && "id" in dialog ? locations.find((location) => location.id === dialog.id) ?? null : null;

  return (
    <div className="space-y-4 font-sans text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{$ui("Clock Locations")}</h1>
          <p className="text-sm text-muted-foreground">{$ui("Places where employees can clock in and out.")}</p>
        </div>
        <div className="flex gap-2">
          <button type="button" className={`${button} w-11 px-0`} onClick={reload} title={$ui("Refresh")} aria-label={$ui("Refresh")}>
            <i className="ri-download-cloud-2-line text-lg text-info" aria-hidden="true" />
          </button>
          {canManage && (
            <button type="button" className="h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
              onClick={() => setDialog({ kind: "form", id: null, branchId: bu })}>+ {$ui("Add Location")}</button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={`${button} w-11 px-0`} aria-label={$ui("More Location actions")}>
                <i className="ri-more-line" aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onSelect={reload}>{$ui("Refresh")}</DropdownMenuItem>
              <DropdownMenuSeparator />
              <StatusStyleMenuItem />
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {offline.length > 0 && (
        <div role="alert" className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {offline.length > 1 && <strong>{$ui("{{value0}} locations are offline", { value0: offline.length })}</strong>}
          {offline.map((location) => (
            <div key={location.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{$ui("{{value0}}, {{value1}} is offline.", { value0: branchName(location.branch_id), value1: location.name })}</strong>{" "}
                {$ui("Last seen")} {lastSeen(location.last_seen)}.
              </span>
              {(hasPosition(location) || canManage) && (
                <button type="button" className={`${button} border-red-300`} onClick={() => details(location)}>{$ui("See details")}</button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2 rounded-xl border border-border bg-card p-4">
        <input type="search" className={`${control} min-w-56 flex-1`} value={search} aria-label={$ui("Search clock locations")}
          placeholder={$ui("Search clock locations...")} onChange={(event) => setFilter("search", event.target.value)} />
        <select className={control} value={bu} aria-label="BU" onChange={(event) => setFilter("bu", event.target.value)}>
          <option value="">{$ui("All BUs")}</option>
          {data?.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
        </select>
        <select className={control} value={type} aria-label={$ui("Clock-in type")} onChange={(event) => setFilter("type", event.target.value)}>
          <option value="">{$ui("All clock-in types")}</option>
          {CLOCK_IN_TYPES.map(([value, label]) => <option key={value} value={value}>{$ui(label)}</option>)}
          <option value="not-set">{$ui("Not set")}</option>
        </select>
        <select className={control} value={status} aria-label={$ui("Status")} onChange={(event) => setFilter("status", event.target.value)}>
          <option value="">{$ui("All statuses")}</option>
          {Object.entries(STATUS_LABELS).map(([value, [label]]) => <option key={value} value={value}>{$ui(label)}</option>)}
        </select>
      </div>

      {loading && !data && <p role="status" className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">{$ui("Loading...")}</p>}
      {failed && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-8 text-center text-sm text-red-800">
          <p>{$ui("Clock locations could not be loaded.")}</p>
          <button type="button" className={`${button} mt-3`} onClick={reload}>{$ui("Retry")}</button>
        </div>
      )}
      {data && filtered && !shown.length && <p role="status" className="p-8 text-center text-sm text-muted-foreground">{$ui("No results match these filters.")}</p>}
      {data && !data.branches.length && <p role="status" className="p-8 text-center text-sm text-muted-foreground">{$ui("Create a Business Unit first, then add its locations.")}</p>}

      {groups.map((group) => (
        <section key={group.id} aria-label={group.name} className="space-y-3">
          <h2 className="text-lg font-semibold">{group.name} <span className="text-sm font-normal text-muted-foreground">{group.employees} {$ui("employees")}</span></h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {group.locations.map(card)}
            {canManage && (
              <button type="button" className="min-h-32 rounded-xl border-2 border-dashed border-border text-sm font-semibold text-primary"
                onClick={() => setDialog({ kind: "form", id: null, branchId: group.id })}>+ {$ui("Add here")}</button>
            )}
          </div>
        </section>
      ))}

      {dialog?.kind === "view" && selected && (
        <ViewGpsDialog location={selected} branchName={branchName(selected.branch_id)} canManage={canManage}
          onEdit={() => edit(selected)} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "form" && data && (
        <LocationFormDialog location={selected} branchId={dialog.branchId} branches={data.branches} locations={locations}
          onClose={() => setDialog(null)} onSaved={() => { setDialog(null); reload(); }} />
      )}
    </div>
  );
}
